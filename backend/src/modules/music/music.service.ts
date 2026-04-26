import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
  Logger,
  forwardRef,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { Repository, DataSource, In, SelectQueryBuilder } from 'typeorm';
import { Queue } from 'bullmq';
import { v4 as uuidv4 } from 'uuid';
import * as crypto from 'crypto';

import { Music, MusicVisibility, ModerationStatus } from './entities/music.entity';
import { MusicVisibilityHistory, OperatorType } from './entities/music-visibility-history.entity';
import { MusicShareLink } from './entities/music-share-link.entity';
import {
  MusicGenerationJob,
  GenerationJobStatus,
} from './entities/music-generation-job.entity';
import { MusicFavorite } from '../social/entities/music-favorite.entity';
import { MusicResonance } from '../social/entities/music-resonance.entity';
import { User } from '../user/entities/user.entity';
import {
  CreateMusicGenerationDto,
  UpdateVisibilityDto,
  MusicQueryDto,
  CreateShareLinkDto,
  ReportMusicPlayDto,
} from './dto/music.dto';
import { CreditsService } from '../credits/credits.service';
import { StorageService } from '../storage/storage.service';
import { PresetResolverService } from './services/preset-resolver.service';
import { MoodSceneCatalogService } from './services/mood-scene-catalog.service';
import { MusicGenerationConfig } from '../../providers/music-provider.interface';
import {
  getEmotionLabel,
  getSceneLabel,
  getEmotionTheme,
  EmotionType,
  ScenePreset,
} from '../../common/constants/emotion.constants';
import {
  DEFAULT_LOCALE,
  SupportedLocale,
} from '../../common/constants/locale.constants';

export interface MusicGenerationJobData {
  jobId: string;
  userId: string;
  prompt: string;
  moodSceneId?: string;
  emotionTag?: string;
  scenePreset?: string;
  advancedConfig?: any;
  resolvedConfig?: Omit<MusicGenerationConfig, 'prompt'>;
}

interface MusicInteractionState {
  resonatedIds: Set<string>;
  favoritedIds: Set<string>;
}

export interface MusicSharePreviewData {
  shareToken: string;
  shareUrl: string;
  redirectUrl: string;
  title: string;
  description: string;
  authorName: string;
  emotionLabel: string | null;
  sceneLabel: string | null;
  themeConfig: {
    primaryColor: string;
    secondaryColor: string;
    gradientDirection: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class MusicService {
  private readonly logger = new Logger(MusicService.name);

  constructor(
    @InjectRepository(Music)
    private readonly musicRepository: Repository<Music>,
    @InjectRepository(MusicVisibilityHistory)
    private readonly visibilityHistoryRepository: Repository<MusicVisibilityHistory>,
    @InjectRepository(MusicShareLink)
    private readonly shareLinkRepository: Repository<MusicShareLink>,
    @InjectRepository(MusicGenerationJob)
    private readonly generationJobRepository: Repository<MusicGenerationJob>,
    @InjectRepository(MusicFavorite)
    private readonly favoriteRepository: Repository<MusicFavorite>,
    @InjectRepository(MusicResonance)
    private readonly resonanceRepository: Repository<MusicResonance>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectQueue('music-generation')
    private readonly musicGenerationQueue: Queue<MusicGenerationJobData>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => CreditsService))
    private readonly creditsService: CreditsService,
    private readonly storageService: StorageService,
    private readonly presetResolverService: PresetResolverService,
    private readonly moodSceneCatalogService: MoodSceneCatalogService,
  ) {}

  // ==================== 音乐生成 ====================

  async createGenerationJob(
    userId: string,
    dto: CreateMusicGenerationDto,
  ): Promise<{ jobId: string }> {
    const resolvedInput = await this.presetResolverService.resolveGenerationInput(dto);
    const normalizedDto: CreateMusicGenerationDto = {
      ...dto,
      moodSceneId: resolvedInput.moodSceneId,
      emotionTag: resolvedInput.emotionTag,
      scenePreset: resolvedInput.scenePreset,
      advancedConfig: resolvedInput.advancedConfig,
    };

    this.validateProviderSpecificConfig(normalizedDto);

    // 只做余额与每日额度预检查，真正扣费在生成成功并落库后执行
    try {
      await this.creditsService.assertCanSpendForMusic(userId);
    } catch (error) {
      throw new BadRequestException(error.message);
    }

    const job = this.generationJobRepository.create({
      userId,
      prompt: resolvedInput.prompt,
      emotionTag: resolvedInput.emotionTag,
      scenePreset: resolvedInput.scenePreset,
      moodSceneId: resolvedInput.moodSceneId,
      advancedConfig: resolvedInput.advancedConfig,
      resolvedConfig: resolvedInput.resolvedConfig,
      status: GenerationJobStatus.QUEUED,
    });

    await this.generationJobRepository.save(job);

    // 将任务加入 BullMQ 队列
    const jobData: MusicGenerationJobData = {
      jobId: job.id,
      userId,
      prompt: resolvedInput.prompt,
      moodSceneId: resolvedInput.moodSceneId,
      emotionTag: resolvedInput.emotionTag,
      scenePreset: resolvedInput.scenePreset,
      advancedConfig: resolvedInput.advancedConfig,
      resolvedConfig: resolvedInput.resolvedConfig as Omit<MusicGenerationConfig, 'prompt'> | undefined,
    };

    await this.musicGenerationQueue.add('generate', jobData, {
      jobId: job.id,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
      removeOnComplete: {
        count: 1000,
        age: 7 * 24 * 3600,
      },
      removeOnFail: {
        count: 5000,
        age: 30 * 24 * 3600,
      },
    });

    this.logger.log(`Music generation job queued: ${job.id}`);

    return { jobId: job.id };
  }

  private validateProviderSpecificConfig(dto: CreateMusicGenerationDto): void {
    const provider = this.configService.get<string>('MUSIC_PROVIDER', 'mock');

    if (provider === 'minimax') {
      const duration = dto.advancedConfig?.duration;
      if (duration !== undefined && (duration < 30 || duration > 240)) {
        throw new BadRequestException(
          'MiniMax 的 advancedConfig.duration 必须在 30 到 240 秒之间',
        );
      }

      const lyrics = dto.advancedConfig?.lyrics?.trim();

      if (lyrics && (lyrics.length < 10 || lyrics.length > 600)) {
        throw new BadRequestException(
          'MiniMax music-1.5 的 advancedConfig.lyrics 长度必须在 10 到 600 字符之间',
        );
      }

      return;
    }

    if (provider !== 'acestep') {
      return;
    }

    const duration = dto.advancedConfig?.duration;
    if (duration !== undefined && (duration < 1 || duration > 240)) {
      throw new BadRequestException(
        'ACE-Step 的 advancedConfig.duration 必须在 1 到 240 秒之间',
      );
    }

    const numberOfSteps = dto.advancedConfig?.numberOfSteps;
    if (numberOfSteps !== undefined && (numberOfSteps < 10 || numberOfSteps > 200)) {
      throw new BadRequestException(
        'ACE-Step 的 advancedConfig.numberOfSteps 必须在 10 到 200 之间',
      );
    }

    const scheduler = dto.advancedConfig?.scheduler;
    if (scheduler && !['euler', 'heun'].includes(scheduler)) {
      throw new BadRequestException(
        'ACE-Step 的 advancedConfig.scheduler 仅支持 euler 或 heun',
      );
    }

    const guidanceType = dto.advancedConfig?.guidanceType;
    if (guidanceType && !['apg', 'cfg', 'cfg_star'].includes(guidanceType)) {
      throw new BadRequestException(
        'ACE-Step 的 advancedConfig.guidanceType 仅支持 apg、cfg 或 cfg_star',
      );
    }
  }

  async getGenerationJob(
    jobId: string,
    userId: string,
    locale: SupportedLocale = DEFAULT_LOCALE,
  ) {
    const job = await this.generationJobRepository.findOne({
      where: { id: jobId },
      relations: ['music', 'music.author'],
    });

    if (!job) {
      throw new NotFoundException('任务不存在');
    }

    if (job.userId !== userId) {
      throw new ForbiddenException('无权查看此任务');
    }

    return {
      id: job.id,
      status: job.status,
      music: job.music
        ? await this.toMusicResponse(job.music, userId, locale)
        : null,
      errorMessage: job.errorMessage,
      createdAt: job.createdAt,
      completedAt: job.completedAt,
    };
  }

  // ==================== 音乐库管理 ====================

  async getMusicList(
    userId: string | undefined,
    query: MusicQueryDto,
    locale: SupportedLocale = DEFAULT_LOCALE,
  ) {
    this.logger.debug(`getMusicList called with userId=${userId}, type=${query.type}`);

    if ((query.type === 'my' || query.type === 'favorites') && !userId) {
      throw new UnauthorizedException('请先登录');
    }

    const qb = this.musicRepository
      .createQueryBuilder('music')
      .leftJoinAndSelect('music.author', 'author');

    // 只显示正常状态的音乐
    qb.where('music.moderationStatus = :status', { status: ModerationStatus.NORMAL });

    // 根据查询类型过滤
    if (query.type === 'my' && userId) {
      // 我的创作：显示所有状态
      qb.andWhere('music.authorId = :userId', { userId });
      qb.andWhere('music.moderationStatus != :removed', { removed: ModerationStatus.REMOVED });
    } else if (query.type === 'favorites' && userId) {
      // 我的收藏：只显示 Public
      qb.innerJoin(
        MusicFavorite,
        'favorite',
        'favorite.musicId = music.id AND favorite.userId = :favoriteUserId',
        { favoriteUserId: userId },
      );
      qb.andWhere('music.visibility = :visibility', { visibility: MusicVisibility.PUBLIC });
    } else {
      // 发现页：只显示 Public
      qb.andWhere('music.visibility = :visibility', { visibility: MusicVisibility.PUBLIC });
    }

    // 情绪标签过滤
    if (query.emotionTag) {
      qb.andWhere(
        '(music.emotionType = :emotionType OR :emotionType = ANY(music.tags))',
        { emotionType: query.emotionTag },
      );
    }

    // 搜索
    if (query.search) {
      qb.andWhere(
        '(music.title ILIKE :search OR music.description ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    // 按作者筛选
    if (query.authorId) {
      qb.andWhere('music.authorId = :authorId', { authorId: query.authorId });
    }

    // 排序
    if (query.sort === 'recommended') {
      const recommendedFreshnessSql =
        'GREATEST(0, 100 - (EXTRACT(EPOCH FROM (NOW() - music."createdAt")) / 86400) * 10)';
      const recommendedScoreSql = `music."playCount" + music."resonanceCount" + music."favoriteCount" + (${recommendedFreshnessSql})`;
      qb.addSelect(recommendedScoreSql, 'recommended_score')
        .orderBy('recommended_score', 'DESC')
        .addOrderBy('music.createdAt', 'DESC');
    } else if (query.sort === 'hot') {
      qb.orderBy('music.playCount', 'DESC')
        .addOrderBy('music.resonanceCount', 'DESC')
        .addOrderBy('music.favoriteCount', 'DESC')
        .addOrderBy('music.createdAt', 'DESC');
    } else if (query.sort === 'latest') {
      qb.orderBy('music.createdAt', 'DESC')
        .addOrderBy('music.playCount', 'DESC');
    } else {
      // 默认：共鸣排序
      qb.orderBy('music.resonanceCount', 'DESC')
        .addOrderBy('music.playCount', 'DESC')
        .addOrderBy('music.createdAt', 'DESC');
    }

    // 分页
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    qb.skip((page - 1) * pageSize).take(pageSize);

    this.logger.debug(`SQL Query: ${qb.getSql()}`);

    const [items, total] = await qb.getManyAndCount();
    this.logger.debug(`Query returned ${total} items`);

    const interactionState = await this.getInteractionState(
      items.map((music) => music.id),
      userId,
    );

    return {
      items: await Promise.all(
        items.map((music) => this.toMusicResponse(music, userId, locale, interactionState)),
      ),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasMore: total > page * pageSize,
      },
    };
  }

  async getMusicById(
    musicId: string,
    userId?: string,
    shareToken?: string,
    locale: SupportedLocale = DEFAULT_LOCALE,
  ) {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
      relations: ['author'],
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    await this.assertAccess(music, userId, shareToken);
    const interactionState = await this.getInteractionState([music.id], userId);

    return this.toMusicResponse(music, userId, locale, interactionState, {
      includeGenerationPrompt: !shareToken,
    });
  }

  async reportMusicPlay(
    musicId: string,
    payload?: ReportMusicPlayDto,
    userId?: string,
  ): Promise<{ message: string; playCount: number }> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    await this.assertAccess(music, userId, payload?.shareToken, {
      trackShareAccess: false,
    });

    await this.musicRepository.increment({ id: musicId }, 'playCount', 1);

    const updatedMusic = await this.musicRepository.findOne({
      where: { id: musicId },
      select: ['id', 'playCount'],
    });

    return {
      message: '播放已记录',
      playCount: updatedMusic?.playCount ?? music.playCount + 1,
    };
  }

  async getMusicDownloadUrl(
    musicId: string,
    userId: string,
  ): Promise<{ downloadUrl: string }> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
      select: ['id', 'title', 'authorId', 'storageKey', 'cdnUrl', 'audioUrl'],
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    if (music.authorId !== userId) {
      throw new ForbiddenException('只能下载自己的音乐');
    }

    const filename = this.buildDownloadFilename(music.title, music.storageKey || music.audioUrl);
    const downloadUrl = await this.storageService.getDownloadUrl(
      music.storageKey,
      music.cdnUrl || music.audioUrl,
      filename,
    );

    return { downloadUrl };
  }

  async getMusicByShareToken(
    shareToken: string,
    userId?: string,
    locale: SupportedLocale = DEFAULT_LOCALE,
  ) {
    const shareLink = await this.findActiveShareLinkByToken(shareToken);

    const music = shareLink.music;

    // 检查可见性
    if (music.visibility === MusicVisibility.PRIVATE) {
      throw new NotFoundException('音乐不存在');
    }

    // 更新访问计数
    shareLink.accessCount += 1;
    await this.shareLinkRepository.save(shareLink);
    const interactionState = await this.getInteractionState([music.id], userId);

    return this.toMusicResponse(music, userId, locale, interactionState, {
      includeGenerationPrompt: false,
    });
  }

  async getSharePreviewData(
    shareToken: string,
    locale: SupportedLocale = DEFAULT_LOCALE,
    shareBaseUrl?: string,
  ): Promise<MusicSharePreviewData> {
    const shareLink = await this.findActiveShareLinkByToken(shareToken);
    const music = shareLink.music;

    if (music.visibility === MusicVisibility.PRIVATE) {
      throw new NotFoundException('音乐不存在');
    }

    const emotionType = music.emotionType || music.emotionTag;
    const theme = getEmotionTheme(emotionType);

    return {
      shareToken,
      shareUrl: this.buildPreviewShareUrl(shareToken, shareBaseUrl),
      redirectUrl: this.buildFrontendShareUrl(shareToken),
      title: music.title,
      description: music.description,
      authorName: music.author?.name || 'Moodity',
      emotionLabel: music.emotionType
        ? getEmotionLabel(music.emotionType, locale)
        : (music.emotionTag ? getEmotionLabel(music.emotionTag as EmotionType, locale) : null),
      sceneLabel: music.scenePreset ? getSceneLabel(music.scenePreset, locale) : null,
      themeConfig: {
        primaryColor: theme.primaryColor,
        secondaryColor: theme.secondaryColor,
        gradientDirection: theme.gradientDirection,
      },
      createdAt: music.createdAt,
      updatedAt: music.updatedAt,
    };
  }

  getEmotionMetadata(locale: SupportedLocale = DEFAULT_LOCALE) {
    return {
      locale,
      items: Object.values(EmotionType).map((emotionType) => {
        const theme = getEmotionTheme(emotionType);

        return {
          emotionType,
          emotionLabel: getEmotionLabel(emotionType, locale),
          themeConfig: {
            themeId: `emotion-${emotionType}`,
            themeVersion: 1,
            primaryColor: theme.primaryColor,
            secondaryColor: theme.secondaryColor,
            gradientDirection: theme.gradientDirection,
            particleType: 'default',
          },
        };
      }),
    };
  }

  getSceneMetadata(locale: SupportedLocale = DEFAULT_LOCALE) {
    return {
      locale,
      items: Object.values(ScenePreset).map((scenePreset) => ({
        scenePreset,
        sceneLabel: getSceneLabel(scenePreset, locale),
      })),
    };
  }

  async deleteMusic(musicId: string, userId: string): Promise<void> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    if (music.authorId !== userId) {
      throw new ForbiddenException('无权删除此音乐');
    }

    // 软删除：将状态改为 REMOVED
    music.moderationStatus = ModerationStatus.REMOVED;
    await this.musicRepository.save(music);

    // 更新用户统计
    await this.userRepository.decrement({ id: userId }, 'musicCount', 1);
  }

  // ==================== 可见性管理 ====================

  async createShareLink(
    musicId: string,
    userId: string,
    options?: CreateShareLinkDto,
  ): Promise<{ shareToken: string; shareUrl: string }> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    if (music.authorId !== userId) {
      throw new ForbiddenException('无权操作此音乐');
    }

    // 生成分享 token
    const shareToken = uuidv4();
    const shareTokenHash = this.hashToken(shareToken);

    // 撤销之前的分享链接
    await this.shareLinkRepository.update(
      { musicId, revokedAt: null as any },
      { revokedAt: new Date() },
    );

    // 创建新的分享链接
    const shareLink = this.shareLinkRepository.create({
      musicId,
      shareTokenHash,
      createdBy: userId,
      sourceStatsEnabled: options?.sourceStatsEnabled ?? true,
    });

    await this.shareLinkRepository.save(shareLink);

    // 更新音乐状态为 Shared（如果当前是 Private）
    if (music.visibility === MusicVisibility.PRIVATE) {
      await this.updateVisibility(music, MusicVisibility.SHARED, userId);
    }

    const shareUrl = this.buildOutboundShareUrl(shareToken);

    // 奖励首次分享灵感值（幂等）
    await this.creditsService.rewardFirstShare(userId);

    return { shareToken, shareUrl };
  }

  buildOutboundShareUrl(shareToken: string): string {
    return this.buildFrontendShareUrl(shareToken);
  }

  buildFrontendShareUrl(shareToken: string): string {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL');
    if (frontendUrl?.trim()) {
      return `${frontendUrl.replace(/\/$/, '')}/share/${shareToken}`;
    }

    return `/share/${shareToken}`;
  }

  buildPreviewShareUrl(shareToken: string, baseUrl?: string): string {
    const normalizedBase =
      baseUrl?.trim()
      || this.configService.get<string>('SHARE_BASE_URL')?.trim()
      || '';

    if (normalizedBase) {
      return `${normalizedBase.replace(/\/$/, '')}/s/${shareToken}`;
    }

    return `/s/${shareToken}`;
  }

  async publishToDiscover(musicId: string, userId: string): Promise<void> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    if (music.authorId !== userId) {
      throw new ForbiddenException('无权操作此音乐');
    }

    if (music.visibility === MusicVisibility.PUBLIC) {
      throw new BadRequestException('音乐已发布');
    }

    await this.updateVisibility(music, MusicVisibility.PUBLIC, userId);

    // 更新发布时间
    music.publishedAt = new Date();
    await this.musicRepository.save(music);

    // 奖励首次分享灵感值（幂等，兼容首次直接公开到发现广场）
    await this.creditsService.rewardFirstShare(userId);
  }

  async unpublish(musicId: string, userId: string): Promise<void> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    if (music.authorId !== userId) {
      throw new ForbiddenException('无权操作此音乐');
    }

    if (music.visibility !== MusicVisibility.PUBLIC) {
      throw new BadRequestException('音乐未发布');
    }

    await this.updateVisibility(music, MusicVisibility.SHARED, userId);
  }

  async unshare(musicId: string, userId: string): Promise<void> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    if (music.authorId !== userId) {
      throw new ForbiddenException('无权操作此音乐');
    }

    if (music.visibility !== MusicVisibility.SHARED) {
      throw new BadRequestException('音乐未分享');
    }

    // 撤销所有分享链接
    await this.shareLinkRepository.update(
      { musicId, revokedAt: null as any },
      { revokedAt: new Date() },
    );

    await this.updateVisibility(music, MusicVisibility.PRIVATE, userId);
  }

  // ==================== 私有方法 ====================

  private async updateVisibility(
    music: Music,
    newVisibility: MusicVisibility,
    userId: string,
  ): Promise<void> {
    const oldVisibility = music.visibility;

    // 记录状态变更历史
    const history = this.visibilityHistoryRepository.create({
      musicId: music.id,
      fromStatus: oldVisibility,
      toStatus: newVisibility,
      changedBy: userId,
      operatorType: OperatorType.USER,
    });

    await this.visibilityHistoryRepository.save(history);

    // 更新音乐状态
    music.visibility = newVisibility;
    await this.musicRepository.save(music);

    this.logger.log(
      `Music ${music.id} visibility changed: ${oldVisibility} -> ${newVisibility}`,
    );
  }

  private async assertAccess(
    music: Music,
    userId?: string,
    shareToken?: string,
    options?: {
      trackShareAccess?: boolean;
    },
  ): Promise<void> {
    const trackShareAccess = options?.trackShareAccess ?? true;

    // 被下架的内容不允许访问
    if (
      music.moderationStatus === ModerationStatus.BLOCKED ||
      music.moderationStatus === ModerationStatus.REMOVED
    ) {
      // 作者可以查看自己被下架的内容
      if (music.authorId === userId) {
        return;
      }

      throw new ForbiddenException('无权访问此音乐');
    }

    // Public 内容所有人可访问
    if (music.visibility === MusicVisibility.PUBLIC) {
      return;
    }

    // 作者可访问自己所有内容
    if (music.authorId === userId) {
      return;
    }

    // Shared 内容需要有效的 shareToken
    if (music.visibility === MusicVisibility.SHARED && shareToken) {
      const shareLink = await this.findValidShareLink(music.id, shareToken);
      if (shareLink) {
        if (trackShareAccess) {
          shareLink.accessCount += 1;
          await this.shareLinkRepository.save(shareLink);
        }
        return;
      }
    }

    throw new ForbiddenException('无权访问此音乐');
  }

  private async toMusicResponse(
    music: Music,
    currentUserId?: string,
    locale: SupportedLocale = DEFAULT_LOCALE,
    interactionState?: MusicInteractionState,
    options?: { includeGenerationPrompt?: boolean },
  ) {
    // 获取主题配置
    const theme = getEmotionTheme(music.emotionType || music.emotionTag);
    const publicMoodSceneId = await this.resolvePublicMoodSceneCode(music.moodSceneId);
    const resolvedInteractionState =
      interactionState ||
      (await this.getInteractionState([music.id], currentUserId));

    return {
      id: music.id,
      title: music.title,
      description: music.description,
      generationPrompt: options?.includeGenerationPrompt === false ? undefined : music.generationPrompt,
      lyrics: music.lyrics,
      tags: music.tags,
      duration: music.duration,
      audioUrl: await this.resolvePlaybackUrl(music),
      // 结构化的情绪/场景/风格信息
      emotionType: music.emotionType || music.emotionTag,
      emotionLabel: music.emotionType
        ? getEmotionLabel(music.emotionType, locale)
        : (music.emotionTag ? getEmotionLabel(music.emotionTag as EmotionType, locale) : null),
      scenePreset: music.scenePreset,
      sceneLabel: music.scenePreset
        ? getSceneLabel(music.scenePreset, locale)
        : null,
      style: music.style,
      moodSceneId: publicMoodSceneId,
      generationConfig: this.toPublicGenerationConfig(music),
      // 主题配置 (供前端渲染)
      themeConfig: {
        themeId: music.themeId || 'default',
        themeVersion: music.themeVersion || 1,
        visualSeed: music.visualSeed,
        primaryColor: theme.primaryColor,
        secondaryColor: theme.secondaryColor,
        gradientDirection: theme.gradientDirection,
        particleType: music.particleType || 'default',
      },
      visibility: music.visibility,
      isCertified: music.isCertified,
      certificateId: music.certificateId,
      resonanceCount: music.resonanceCount,
      favoriteCount: music.favoriteCount,
      playCount: music.playCount,
      isResonated: resolvedInteractionState.resonatedIds.has(music.id),
      isFavorited: resolvedInteractionState.favoritedIds.has(music.id),
      author: {
        id: music.author.id,
        name: music.author.name,
        avatar: music.author.avatar,
      },
      createdAt: music.createdAt,
      publishedAt: music.publishedAt,
    };
  }

  private async resolvePublicMoodSceneCode(
    moodSceneId?: string | null,
  ): Promise<string | undefined> {
    if (!moodSceneId) {
      return undefined;
    }

    const moodScene = await this.moodSceneCatalogService.resolveMoodScene(moodSceneId, {
      includeDisabled: true,
    });
    return moodScene?.code || moodSceneId;
  }

  private async getInteractionState(
    musicIds: string[],
    currentUserId?: string,
  ): Promise<MusicInteractionState> {
    if (!currentUserId || musicIds.length === 0) {
      return {
        resonatedIds: new Set<string>(),
        favoritedIds: new Set<string>(),
      };
    }

    const uniqueMusicIds = [...new Set(musicIds)];
    const [resonances, favorites] = await Promise.all([
      this.resonanceRepository.find({
        where: {
          userId: currentUserId,
          musicId: In(uniqueMusicIds),
        },
        select: ['musicId'],
      }),
      this.favoriteRepository.find({
        where: {
          userId: currentUserId,
          musicId: In(uniqueMusicIds),
        },
        select: ['musicId'],
      }),
    ]);

    return {
      resonatedIds: new Set(resonances.map((item) => item.musicId)),
      favoritedIds: new Set(favorites.map((item) => item.musicId)),
    };
  }

  private toPublicGenerationConfig(music: Music): Record<string, unknown> | undefined {
    const source = music.resolvedConfig || {};

    const visibleConfig = {
      emotionTag:
        this.readResolvedString(source.emotionTag) ??
        music.emotionType ??
        music.emotionTag ??
        undefined,
      scenePreset:
        this.readResolvedString(source.scenePreset) ??
        music.scenePreset ??
        undefined,
      style:
        this.readResolvedString(source.style) ??
        music.style ??
        undefined,
      instruments: this.readResolvedStringArray(source.instruments),
      vocalStyle: this.readResolvedString(source.vocalStyle),
      tempo: this.readResolvedString(source.tempo),
      duration: this.readResolvedNumber(source.duration),
      weather: this.readResolvedString(source.weather),
      timeOfDay: this.readResolvedString(source.timeOfDay),
      activity: this.readResolvedString(source.activity),
      location: this.readResolvedString(source.location),
      lyricLanguage: this.readResolvedLyricLanguage(source.lyricLanguage),
      lyrics:
        this.readResolvedString(source.lyrics) ??
        music.lyrics ??
        undefined,
    };

    const entries = Object.entries(visibleConfig).filter(([, value]) => value != null);
    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  }

  private readResolvedString(value: unknown): string | undefined {
    return typeof value === 'string' && value.trim() ? value : undefined;
  }

  private readResolvedStringArray(value: unknown): string[] | undefined {
    if (!Array.isArray(value)) {
      return undefined;
    }

    const items = value.filter((item): item is string => typeof item === 'string' && !!item.trim());
    return items.length > 0 ? items : undefined;
  }

  private readResolvedNumber(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }

  private readResolvedLyricLanguage(value: unknown): 'zh' | 'en' | undefined {
    return value === 'zh' || value === 'en' ? value : undefined;
  }

  private buildDownloadFilename(title: string, source?: string | null): string {
    const trimmedTitle = title?.trim() || 'Moodity Music';
    const sanitizedTitle = trimmedTitle.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '').trim() || 'Moodity Music';

    const extension = this.resolveAudioExtension(source);
    return sanitizedTitle.toLowerCase().endsWith(`.${extension}`)
      ? sanitizedTitle
      : `${sanitizedTitle}.${extension}`;
  }

  private resolveAudioExtension(source?: string | null): string {
    if (!source) {
      return 'mp3';
    }

    try {
      const pathname = new URL(source).pathname;
      const ext = pathname.split('.').pop()?.toLowerCase();
      return ext || 'mp3';
    } catch {
      const ext = source.split('.').pop()?.toLowerCase();
      return ext || 'mp3';
    }
  }

  private async resolvePlaybackUrl(
    music: Pick<Music, 'storageKey' | 'cdnUrl' | 'audioUrl'>,
  ): Promise<string | null> {
    if (music.storageKey) {
      try {
        return await this.storageService.generateSignedUrl(music.storageKey);
      } catch (error) {
        this.logger.warn(
          `Failed to generate signed playback URL for ${music.storageKey}: ${error.message}`,
        );
      }
    }

    return music.cdnUrl || music.audioUrl || null;
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private async findActiveShareLinkByToken(shareToken: string): Promise<MusicShareLink> {
    const tokenHash = this.hashToken(shareToken);

    const shareLink = await this.shareLinkRepository.findOne({
      where: { shareTokenHash: tokenHash },
      relations: ['music', 'music.author'],
    });

    if (!shareLink || shareLink.revokedAt) {
      throw new NotFoundException('分享链接无效或已过期');
    }

    return shareLink;
  }

  private async findValidShareLink(
    musicId: string,
    shareToken: string,
  ): Promise<MusicShareLink | null> {
    const tokenHash = this.hashToken(shareToken);

    return this.shareLinkRepository
      .createQueryBuilder('shareLink')
      .where('shareLink.musicId = :musicId', { musicId })
      .andWhere('shareLink.shareTokenHash = :tokenHash', { tokenHash })
      .andWhere('shareLink.revokedAt IS NULL')
      .getOne();
  }
}
