import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
  Inject,
  forwardRef,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Between, In, EntityManager } from 'typeorm';

import { Report, ReportStatus, ReportTargetType } from './entities/report.entity';
import { AdminAuditLog } from './entities/admin-audit-log.entity';
import { User, UserRole } from '../user/entities/user.entity';
import { Music, ModerationStatus } from '../music/entities/music.entity';
import { MusicGenerationJob, GenerationJobStatus } from '../music/entities/music-generation-job.entity';
import { ConfigManifest } from '../music/entities/config-manifest.entity';
import { MoodScene } from '../music/entities/mood-scene.entity';
import { MoodSceneLocale } from '../music/entities/mood-scene-locale.entity';
import { PresetOption } from '../music/entities/preset-option.entity';
import { PresetOptionLocale } from '../music/entities/preset-option-locale.entity';
import { CopyrightClaimJob, CopyrightClaimStatus } from '../copyright/entities/copyright-claim-job.entity';
import { CreditRule } from '../credits/entities/credit-rule.entity';
import { CreditsService } from '../credits/credits.service';
import { StorageService } from '../storage/storage.service';
import {
  MOOD_SCENE_MANIFEST_SCOPE,
} from '../../common/constants/mood-scene.constants';
import {
  getDefaultPresetOptionSeeds,
  PRESET_MANIFEST_SCOPE,
  PresetOptionCategory,
} from '../../common/constants/preset.constants';
import { SupportedLocale } from '../../common/constants/locale.constants';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    @InjectRepository(Report)
    private readonly reportRepository: Repository<Report>,
    @InjectRepository(AdminAuditLog)
    private readonly auditLogRepository: Repository<AdminAuditLog>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Music)
    private readonly musicRepository: Repository<Music>,
    @InjectRepository(MusicGenerationJob)
    private readonly generationJobRepository: Repository<MusicGenerationJob>,
    @InjectRepository(ConfigManifest)
    private readonly configManifestRepository: Repository<ConfigManifest>,
    @InjectRepository(MoodScene)
    private readonly moodSceneRepository: Repository<MoodScene>,
    @InjectRepository(MoodSceneLocale)
    private readonly moodSceneLocaleRepository: Repository<MoodSceneLocale>,
    @InjectRepository(PresetOption)
    private readonly presetOptionRepository: Repository<PresetOption>,
    @InjectRepository(PresetOptionLocale)
    private readonly presetOptionLocaleRepository: Repository<PresetOptionLocale>,
    @InjectRepository(CopyrightClaimJob)
    private readonly copyrightJobRepository: Repository<CopyrightClaimJob>,
    @InjectRepository(CreditRule)
    private readonly creditRuleRepository: Repository<CreditRule>,
    private readonly dataSource: DataSource,
    @Inject(forwardRef(() => CreditsService))
    private readonly creditsService: CreditsService,
    private readonly storageService: StorageService,
  ) {}

  // ==================== 举报管理 ====================

  async getReports(query: {
    status?: ReportStatus;
    targetType?: ReportTargetType;
    page?: number;
    pageSize?: number;
  }) {
    const { status, targetType, page = 1, pageSize = 20 } = query;

    const qb = this.reportRepository
      .createQueryBuilder('report')
      .leftJoinAndSelect('report.reporter', 'reporter')
      .leftJoinAndSelect('report.handler', 'handler');

    if (status) {
      qb.andWhere('report.status = :status', { status });
    }

    if (targetType) {
      qb.andWhere('report.targetType = :targetType', { targetType });
    }

    qb.orderBy('report.createdAt', 'DESC');
    qb.skip((page - 1) * pageSize).take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((report) => ({
        id: report.id,
        targetType: report.targetType,
        targetId: report.targetId,
        reason: report.reason,
        description: report.description,
        status: report.status,
        reporter: {
          id: report.reporter?.id,
          name: report.reporter?.name,
        },
        handledBy: report.handler
          ? { id: report.handler.id, name: report.handler.name }
          : null,
        handleNote: report.handleNote,
        handledAt: report.handledAt,
        createdAt: report.createdAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  async handleReport(
    reportId: string,
    adminId: string,
    action: 'dismiss' | 'takedown' | 'ban_user',
    note: string,
  ): Promise<void> {
    const report = await this.reportRepository.findOne({
      where: { id: reportId },
    });

    if (!report) {
      throw new NotFoundException('举报不存在');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 更新举报状态
      report.status =
        action === 'dismiss' ? ReportStatus.DISMISSED : ReportStatus.RESOLVED;
      report.handledBy = adminId;
      report.handleNote = note;
      report.handledAt = new Date();

      await queryRunner.manager.save(report);

      // 执行对应操作
      if (action === 'takedown' && report.targetType === ReportTargetType.MUSIC) {
        await queryRunner.manager.update(
          Music,
          { id: report.targetId },
          { moderationStatus: ModerationStatus.BLOCKED },
        );
      }

      if (action === 'ban_user' && report.targetType === ReportTargetType.USER) {
        await queryRunner.manager.update(
          User,
          { id: report.targetId },
          { role: UserRole.USER, isActive: false },
        );
      }

      // 记录审计日志
      await this.createAuditLog(
        adminId,
        `report_${action}`,
        'report',
        reportId,
        { action, note, targetId: report.targetId },
        queryRunner.manager,
      );

      await queryRunner.commitTransaction();
      this.logger.log(`Report ${reportId} handled: ${action}`);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async createReport(input: {
    reporterId: string;
    targetType: ReportTargetType;
    targetId: string;
    reason: string;
    description?: string;
  }) {
    const { reporterId, targetType, targetId, reason, description } = input;

    if (targetType === ReportTargetType.USER) {
      const targetUser = await this.userRepository.findOne({ where: { id: targetId } });
      if (!targetUser) {
        throw new NotFoundException('举报目标用户不存在');
      }

      if (targetId === reporterId) {
        throw new BadRequestException('不能举报自己');
      }
    } else if (targetType === ReportTargetType.MUSIC) {
      const targetMusic = await this.musicRepository.findOne({ where: { id: targetId } });
      if (!targetMusic) {
        throw new NotFoundException('举报目标音乐不存在');
      }

      if (targetMusic.authorId === reporterId) {
        throw new BadRequestException('不能举报自己的音乐');
      }
    } else {
      throw new BadRequestException('当前暂不支持评论举报');
    }

    const existing = await this.reportRepository.findOne({
      where: {
        reporterId,
        targetType,
        targetId,
        status: In([ReportStatus.PENDING, ReportStatus.REVIEWING]),
      },
    });

    if (existing) {
      throw new BadRequestException('已提交举报，请勿重复提交');
    }

    const report = this.reportRepository.create({
      reporterId,
      targetType,
      targetId,
      reason,
      description: description?.trim() || undefined,
      status: ReportStatus.PENDING,
    });

    await this.reportRepository.save(report);

    return {
      id: report.id,
      status: report.status,
      message: '举报已提交',
      createdAt: report.createdAt,
    };
  }

  async getMyReports(query: {
    reporterId: string;
    page?: number;
    pageSize?: number;
  }) {
    const { reporterId, page = 1, pageSize = 20 } = query;

    const qb = this.reportRepository
      .createQueryBuilder('report')
      .where('report.reporterId = :reporterId', { reporterId })
      .orderBy('report.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((report) => ({
        id: report.id,
        targetType: report.targetType,
        targetId: report.targetId,
        reason: report.reason,
        description: report.description,
        status: report.status,
        handleNote: report.handleNote,
        handledAt: report.handledAt,
        createdAt: report.createdAt,
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasMore: total > page * pageSize,
      },
    };
  }

  // ==================== 内容管理 ====================

  async takedownMusic(
    musicId: string,
    adminId: string,
    reason: string,
  ): Promise<void> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    music.moderationStatus = ModerationStatus.REMOVED;
    await this.musicRepository.save(music);

    await this.createAuditLog(adminId, 'takedown_music', 'music', musicId, {
      reason,
    });
  }

  async restoreMusic(
    musicId: string,
    adminId: string,
    reason: string,
  ): Promise<void> {
    await this.musicRepository.update(
      { id: musicId },
      { moderationStatus: ModerationStatus.NORMAL },
    );

    await this.createAuditLog(adminId, 'restore_music', 'music', musicId, {
      reason,
    });
  }

  async getMusics(query: {
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const { search, page = 1, pageSize = 20 } = query;

    const qb = this.musicRepository
      .createQueryBuilder('music')
      .leftJoinAndSelect('music.author', 'author');

    if (search) {
      qb.andWhere(
        `(
          music.title ILIKE :search
          OR music.description ILIKE :search
          OR author.name ILIKE :search
          OR author.email ILIKE :search
        )`,
        { search: `%${search}%` },
      );
    }

    qb.orderBy('music.createdAt', 'DESC');
    qb.skip((page - 1) * pageSize).take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: await Promise.all(items.map(async (music) => ({
        id: music.id,
        title: music.title,
        description: music.description,
        audioUrl: await this.resolvePlaybackUrl(music),
        visibility: music.visibility,
        moderationStatus: music.moderationStatus,
        provider: music.provider,
        duration: music.duration,
        resonanceCount: music.resonanceCount,
        favoriteCount: music.favoriteCount,
        playCount: music.playCount,
        emotionType: music.emotionType || music.emotionTag,
        scenePreset: music.scenePreset,
        style: music.style,
        moodSceneId: music.moodSceneId,
        generationPrompt: music.generationPrompt,
        author: music.author
          ? {
              id: music.author.id,
              name: music.author.name,
              email: music.author.email,
            }
          : null,
        createdAt: music.createdAt,
        publishedAt: music.publishedAt,
      }))),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasMore: page * pageSize < total,
      },
    };
  }

  async getMusicDetail(musicId: string) {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
      relations: ['author'],
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    const generationJob = music.generationJobId
      ? await this.generationJobRepository.findOne({
          where: { id: music.generationJobId },
          select: ['id', 'aiInputs'],
        })
      : null;

    return {
      id: music.id,
      title: music.title,
      description: music.description,
      lyrics: music.lyrics,
      tags: music.tags,
      audioUrl: await this.resolvePlaybackUrl(music),
      visibility: music.visibility,
      moderationStatus: music.moderationStatus,
      provider: music.provider,
      duration: music.duration,
      resonanceCount: music.resonanceCount,
      favoriteCount: music.favoriteCount,
      playCount: music.playCount,
      emotionType: music.emotionType || music.emotionTag,
      scenePreset: music.scenePreset,
      style: music.style,
      moodSceneId: music.moodSceneId,
      generationPrompt: music.generationPrompt,
      resolvedConfig: music.resolvedConfig,
      aiInputs: generationJob?.aiInputs || null,
      themeId: music.themeId,
      themeVersion: music.themeVersion,
      visualSeed: music.visualSeed,
      particleType: music.particleType,
      isCertified: music.isCertified,
      certificateId: music.certificateId,
      generationJobId: music.generationJobId,
      generationCost: music.generationCost,
      author: music.author
        ? {
            id: music.author.id,
            name: music.author.name,
            email: music.author.email,
          }
        : null,
      createdAt: music.createdAt,
      updatedAt: music.updatedAt,
      publishedAt: music.publishedAt,
    };
  }

  async getPresetOptions(query: {
    category?: PresetOptionCategory;
    search?: string;
    enabled?: boolean;
    page?: number;
    pageSize?: number;
  }) {
    const { category, search, enabled, page = 1, pageSize = 20 } = query;

    const qb = this.presetOptionRepository
      .createQueryBuilder('presetOption')
      .leftJoinAndSelect('presetOption.locales', 'locale')
      .distinct(true);

    if (category) {
      qb.andWhere('presetOption.category = :category', { category });
    }

    if (enabled !== undefined) {
      qb.andWhere('presetOption.enabled = :enabled', { enabled });
    }

    if (search) {
      qb.andWhere(
        `(
          presetOption.code ILIKE :search
          OR locale.label ILIKE :search
          OR locale.description ILIKE :search
        )`,
        { search: `%${search}%` },
      );
    }

    qb.orderBy('presetOption.category', 'ASC')
      .addOrderBy('presetOption.displayOrder', 'ASC')
      .addOrderBy('presetOption.createdAt', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((item) => this.serializePresetOption(item)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasMore: page * pageSize < total,
      },
    };
  }

  async getPresetOptionDetail(presetOptionId: string) {
    const presetOption = await this.presetOptionRepository.findOne({
      where: { id: presetOptionId },
      relations: ['locales'],
    });

    if (!presetOption) {
      throw new NotFoundException('基础预设不存在');
    }

    return this.serializePresetOption(presetOption);
  }

  async createPresetOption(
    dto: {
      category: PresetOptionCategory;
      code: string;
      enabled?: boolean;
      displayOrder?: number;
      icon?: string;
      names: Record<string, string>;
      descriptions?: Record<string, string>;
      themeId?: string;
      themeVersion?: number;
      primaryColor?: string;
      secondaryColor?: string;
      gradientDirection?: string;
      particleType?: string;
      metadata?: Record<string, unknown>;
    },
    adminId: string,
  ) {
    const payload = this.buildPresetOptionPayload(dto);

    const existing = await this.presetOptionRepository.findOne({
      where: { category: payload.category, code: payload.code },
      select: ['id'],
    });
    if (existing) {
      throw new BadRequestException(`基础预设 code 已存在：${payload.category}/${payload.code}`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const presetOptionRepo = queryRunner.manager.getRepository(PresetOption);
      const presetOption = presetOptionRepo.create({
        category: payload.category,
        code: payload.code,
        enabled: payload.enabled,
        displayOrder: payload.displayOrder,
        icon: payload.icon,
        themeId: payload.themeId,
        themeVersion: payload.themeVersion,
        primaryColor: payload.primaryColor,
        secondaryColor: payload.secondaryColor,
        gradientDirection: payload.gradientDirection,
        particleType: payload.particleType,
        metadata: payload.metadata,
      });

      const saved = await queryRunner.manager.save(presetOption);
      await this.replacePresetOptionLocales(saved.id, payload.locales, queryRunner.manager);
      await this.bumpPresetManifest(queryRunner.manager);
      await this.createAuditLog(
        adminId,
        'create_preset_option',
        'preset_option',
        saved.id,
        {
          category: saved.category,
          code: saved.code,
          enabled: saved.enabled,
          displayOrder: saved.displayOrder,
        },
        queryRunner.manager,
      );

      await queryRunner.commitTransaction();
      return this.getPresetOptionDetail(saved.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async updatePresetOption(
    presetOptionId: string,
    dto: {
      code?: string;
      enabled?: boolean;
      displayOrder?: number;
      icon?: string;
      names?: Record<string, string>;
      descriptions?: Record<string, string>;
      themeId?: string;
      themeVersion?: number;
      primaryColor?: string;
      secondaryColor?: string;
      gradientDirection?: string;
      particleType?: string;
      metadata?: Record<string, unknown>;
    },
    adminId: string,
  ) {
    const existing = await this.presetOptionRepository.findOne({
      where: { id: presetOptionId },
      relations: ['locales'],
    });

    if (!existing) {
      throw new NotFoundException('基础预设不存在');
    }

    const payload = this.buildPresetOptionPayload(dto, existing);

    const duplicate = await this.presetOptionRepository.findOne({
      where: { category: existing.category, code: payload.code },
      select: ['id'],
    });
    if (duplicate && duplicate.id !== presetOptionId) {
      throw new BadRequestException(`基础预设 code 已存在：${existing.category}/${payload.code}`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      existing.code = payload.code;
      existing.enabled = payload.enabled;
      existing.displayOrder = payload.displayOrder;
      existing.icon = payload.icon ?? null;
      existing.themeId = payload.themeId ?? null;
      existing.themeVersion = payload.themeVersion ?? null;
      existing.primaryColor = payload.primaryColor ?? null;
      existing.secondaryColor = payload.secondaryColor ?? null;
      existing.gradientDirection = payload.gradientDirection ?? null;
      existing.particleType = payload.particleType ?? null;
      existing.metadata = payload.metadata;

      await queryRunner.manager.save(existing);
      await this.replacePresetOptionLocales(existing.id, payload.locales, queryRunner.manager);
      await this.bumpPresetManifest(queryRunner.manager);
      await this.createAuditLog(
        adminId,
        'update_preset_option',
        'preset_option',
        existing.id,
        {
          category: existing.category,
          code: existing.code,
          enabled: existing.enabled,
          displayOrder: existing.displayOrder,
        },
        queryRunner.manager,
      );

      await queryRunner.commitTransaction();
      return this.getPresetOptionDetail(existing.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getMoodScenes(query: {
    search?: string;
    enabled?: boolean;
    page?: number;
    pageSize?: number;
  }) {
    const { search, enabled, page = 1, pageSize = 20 } = query;

    const qb = this.moodSceneRepository
      .createQueryBuilder('moodScene')
      .leftJoinAndSelect('moodScene.locales', 'locale')
      .distinct(true);

    if (enabled !== undefined) {
      qb.andWhere('moodScene.enabled = :enabled', { enabled });
    }

    if (search) {
      qb.andWhere(
        `(
          moodScene.code ILIKE :search
          OR locale.name ILIKE :search
          OR locale.description ILIKE :search
        )`,
        { search: `%${search}%` },
      );
    }

    qb.orderBy('moodScene.displayOrder', 'ASC')
      .addOrderBy('moodScene.createdAt', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((item) => this.serializeMoodScene(item)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasMore: page * pageSize < total,
      },
    };
  }

  async getMoodSceneDetail(moodSceneId: string) {
    const moodScene = await this.moodSceneRepository.findOne({
      where: { id: moodSceneId },
      relations: ['locales'],
    });

    if (!moodScene) {
      throw new NotFoundException('情绪场景预设不存在');
    }

    return this.serializeMoodScene(moodScene);
  }

  async createMoodScene(
    dto: {
      code: string;
      enabled?: boolean;
      displayOrder?: number;
      emoji?: string;
      names: Record<string, string>;
      descriptions?: Record<string, string>;
      defaults: Record<string, unknown>;
      musicParams?: Record<string, unknown>;
      metadata?: Record<string, unknown>;
    },
    adminId: string,
  ) {
    const payload = await this.buildMoodScenePayload(dto);

    const existing = await this.moodSceneRepository.findOne({
      where: { code: payload.code },
      select: ['id'],
    });
    if (existing) {
      throw new BadRequestException(`情绪场景预设 code 已存在：${payload.code}`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const moodSceneRepo = queryRunner.manager.getRepository(MoodScene);
      const moodScene = moodSceneRepo.create({
        code: payload.code,
        enabled: payload.enabled,
        displayOrder: payload.displayOrder,
        emoji: payload.emoji,
        defaults: payload.defaults,
        musicParams: payload.musicParams,
        metadata: payload.metadata,
      });

      const saved = await queryRunner.manager.save(moodScene);
      await this.replaceMoodSceneLocales(saved.id, payload.locales, queryRunner.manager);
      await this.bumpMoodSceneManifest(queryRunner.manager);
      await this.createAuditLog(
        adminId,
        'create_mood_scene',
        'mood_scene',
        saved.id,
        {
          code: saved.code,
          enabled: saved.enabled,
          displayOrder: saved.displayOrder,
        },
        queryRunner.manager,
      );

      await queryRunner.commitTransaction();
      return this.getMoodSceneDetail(saved.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async updateMoodScene(
    moodSceneId: string,
    dto: {
      code?: string;
      enabled?: boolean;
      displayOrder?: number;
      emoji?: string;
      names?: Record<string, string>;
      descriptions?: Record<string, string>;
      defaults?: Record<string, unknown>;
      musicParams?: Record<string, unknown>;
      metadata?: Record<string, unknown>;
    },
    adminId: string,
  ) {
    const existing = await this.moodSceneRepository.findOne({
      where: { id: moodSceneId },
      relations: ['locales'],
    });

    if (!existing) {
      throw new NotFoundException('情绪场景预设不存在');
    }

    const payload = await this.buildMoodScenePayload(dto, existing);

    const duplicate = await this.moodSceneRepository.findOne({
      where: { code: payload.code },
      select: ['id'],
    });
    if (duplicate && duplicate.id !== moodSceneId) {
      throw new BadRequestException(`情绪场景预设 code 已存在：${payload.code}`);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      existing.code = payload.code;
      existing.enabled = payload.enabled;
      existing.displayOrder = payload.displayOrder;
      existing.emoji = payload.emoji;
      existing.defaults = payload.defaults;
      existing.musicParams = payload.musicParams;
      existing.metadata = payload.metadata;

      await queryRunner.manager.save(existing);
      await this.replaceMoodSceneLocales(existing.id, payload.locales, queryRunner.manager);
      await this.bumpMoodSceneManifest(queryRunner.manager);
      await this.createAuditLog(
        adminId,
        'update_mood_scene',
        'mood_scene',
        existing.id,
        {
          code: existing.code,
          enabled: existing.enabled,
          displayOrder: existing.displayOrder,
        },
        queryRunner.manager,
      );

      await queryRunner.commitTransaction();
      return this.getMoodSceneDetail(existing.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  // ==================== 用户管理 ====================

  async getUsers(query: {
    search?: string;
    page?: number;
    pageSize?: number;
  }) {
    const { search, page = 1, pageSize = 20 } = query;

    const qb = this.userRepository.createQueryBuilder('user');

    if (search) {
      qb.andWhere(
        '(user.email ILIKE :search OR user.name ILIKE :search)',
        { search: `%${search}%` }
      );
    }

    qb.orderBy('user.createdAt', 'DESC');
    qb.skip((page - 1) * pageSize).take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasMore: page * pageSize < total,
      },
    };
  }

  async banUser(userId: string, adminId: string, reason: string): Promise<void> {
    await this.userRepository.update({ id: userId }, { isActive: false });

    await this.createAuditLog(adminId, 'ban_user', 'user', userId, { reason });
  }

  async unbanUser(
    userId: string,
    adminId: string,
    reason: string,
  ): Promise<void> {
    await this.userRepository.update({ id: userId }, { isActive: true });

    await this.createAuditLog(adminId, 'unban_user', 'user', userId, { reason });
  }

  // ==================== 任务监控 ====================

  async getGenerationJobs(query: {
    status?: GenerationJobStatus;
    page?: number;
    pageSize?: number;
  }) {
    const { status, page = 1, pageSize = 20 } = query;

    const qb = this.generationJobRepository
      .createQueryBuilder('job')
      .leftJoinAndSelect('job.user', 'user');

    if (status) {
      qb.andWhere('job.status = :status', { status });
    }

    qb.orderBy('job.createdAt', 'DESC');
    qb.skip((page - 1) * pageSize).take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((job) => ({
        id: job.id,
        userId: job.userId,
        userName: job.user?.name,
        status: job.status,
        provider: job.provider,
        cost: job.cost,
        durationMs: job.durationMs,
        errorMessage: job.errorMessage,
        retryCount: job.retryCount,
        createdAt: job.createdAt,
        completedAt: job.completedAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  async retryGenerationJob(jobId: string, adminId: string): Promise<void> {
    const job = await this.generationJobRepository.findOne({
      where: { id: jobId },
    });

    if (!job) {
      throw new NotFoundException('任务不存在');
    }

    if (job.status !== GenerationJobStatus.FAILED) {
      throw new ForbiddenException('只能重试失败的任务');
    }

    job.status = GenerationJobStatus.QUEUED;
    job.errorMessage = '';
    job.retryCount += 1;

    await this.generationJobRepository.save(job);

    // TODO: 重新加入队列

    await this.createAuditLog(adminId, 'retry_generation_job', 'job', jobId, {});
  }

  async getCopyrightJobs(query: {
    status?: CopyrightClaimStatus;
    page?: number;
    pageSize?: number;
  }) {
    const { status, page = 1, pageSize = 20 } = query;

    const qb = this.copyrightJobRepository
      .createQueryBuilder('job')
      .leftJoinAndSelect('job.user', 'user');

    if (status) {
      qb.andWhere('job.status = :status', { status });
    }

    qb.orderBy('job.createdAt', 'DESC');
    qb.skip((page - 1) * pageSize).take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((job) => ({
        id: job.id,
        musicId: job.musicId,
        userId: job.userId,
        claimantAddress: job.claimantAddress ?? job.walletAddress,
        publishAddress: job.publishAddress,
        walletAddress: job.claimantAddress ?? job.walletAddress,
        status: job.status,
        claimTxHash: job.claimTxHash,
        relayProvider: job.relayProvider,
        relayMethod: job.relayMethod,
        relayJobId: job.relayJobId,
        relayStatus: job.relayStatus,
        relayErrorCode: job.relayErrorCode,
        relayErrorMessage: job.relayErrorMessage,
        relayLastSyncedAt: job.relayLastSyncedAt,
        publishTxHash: job.publishTxHash,
        publishRelayProvider: job.publishRelayProvider,
        publishRelayJobId: job.publishRelayJobId,
        publishRelayStatus: job.publishRelayStatus,
        publishRelayErrorCode: job.publishRelayErrorCode,
        publishRelayErrorMessage: job.publishRelayErrorMessage,
        publishRelayLastSyncedAt: job.publishRelayLastSyncedAt,
        publishedAt: job.publishedAt,
        batchId: job.batchId,
        certificateId: job.certificateId,
        errorMessage: job.errorMessage,
        user: job.user
          ? {
              id: job.user.id,
              name: job.user.name,
              email: job.user.email,
            }
          : null,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
        completedAt: job.completedAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  // ==================== 统计数据 ====================

  async getDashboardStats() {
    const today = new Date();
    const todayStart = new Date(today.setHours(0, 0, 0, 0));
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      newUsersToday,
      totalMusics,
      newMusicsToday,
      totalGenerationJobs,
      pendingJobs,
      failedJobsToday,
      totalCopyrightJobs,
      pendingCopyrightJobs,
      pendingReports,
    ] = await Promise.all([
      this.userRepository.count(),
      this.userRepository.count({
        where: { createdAt: Between(todayStart, new Date()) },
      }),
      this.musicRepository.count(),
      this.musicRepository.count({
        where: { createdAt: Between(todayStart, new Date()) },
      }),
      this.generationJobRepository.count(),
      this.generationJobRepository.count({
        where: { status: GenerationJobStatus.QUEUED },
      }),
      this.generationJobRepository.count({
        where: {
          status: GenerationJobStatus.FAILED,
          createdAt: Between(todayStart, new Date()),
        },
      }),
      this.copyrightJobRepository.count(),
      this.copyrightJobRepository.count({
        where: { status: CopyrightClaimStatus.PROCESSING },
      }),
      this.reportRepository.count({
        where: { status: ReportStatus.PENDING },
      }),
    ]);

    return {
      users: {
        total: totalUsers,
        newToday: newUsersToday,
      },
      musics: {
        total: totalMusics,
        newToday: newMusicsToday,
      },
      generationJobs: {
        total: totalGenerationJobs,
        pending: pendingJobs,
        failedToday: failedJobsToday,
      },
      copyrightJobs: {
        total: totalCopyrightJobs,
        pending: pendingCopyrightJobs,
      },
      reports: {
        pending: pendingReports,
      },
    };
  }

  // ==================== 审计日志 ====================

  async getAuditLogs(query: {
    adminId?: string;
    action?: string;
    targetType?: string;
    page?: number;
    pageSize?: number;
  }) {
    const { adminId, action, targetType, page = 1, pageSize = 20 } = query;

    const qb = this.auditLogRepository
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.admin', 'admin');

    if (adminId) {
      qb.andWhere('log.adminId = :adminId', { adminId });
    }

    if (action) {
      qb.andWhere('log.action = :action', { action });
    }

    if (targetType) {
      qb.andWhere('log.targetType = :targetType', { targetType });
    }

    qb.orderBy('log.createdAt', 'DESC');
    qb.skip((page - 1) * pageSize).take(pageSize);

    const [items, total] = await qb.getManyAndCount();

    return { items, total, page, pageSize };
  }

  private async createAuditLog(
    adminId: string,
    action: string,
    targetType: string,
    targetId: string,
    details: any,
    manager?: any,
  ): Promise<void> {
    const log = this.auditLogRepository.create({
      adminId,
      action,
      targetType,
      targetId,
      details,
    });

    if (manager) {
      await manager.save(log);
    } else {
      await this.auditLogRepository.save(log);
    }
  }

  private serializePresetOption(presetOption: PresetOption) {
    const localeMap = new Map(
      (presetOption.locales || []).map((locale) => [locale.locale, locale]),
    );

    return {
      id: presetOption.id,
      category: presetOption.category,
      code: presetOption.code,
      enabled: presetOption.enabled,
      displayOrder: presetOption.displayOrder,
      icon: presetOption.icon || null,
      names: {
        zh: localeMap.get('zh')?.label || '',
        en: localeMap.get('en')?.label || '',
      },
      descriptions: {
        zh: localeMap.get('zh')?.description || '',
        en: localeMap.get('en')?.description || '',
      },
      themeId: presetOption.themeId || null,
      themeVersion: presetOption.themeVersion || null,
      primaryColor: presetOption.primaryColor || null,
      secondaryColor: presetOption.secondaryColor || null,
      gradientDirection: presetOption.gradientDirection || null,
      particleType: presetOption.particleType || null,
      metadata: presetOption.metadata || {},
      createdAt: presetOption.createdAt,
      updatedAt: presetOption.updatedAt,
    };
  }

  private buildPresetOptionPayload(
    dto: {
      category?: PresetOptionCategory;
      code?: string;
      enabled?: boolean;
      displayOrder?: number;
      icon?: string;
      names?: Record<string, string>;
      descriptions?: Record<string, string>;
      themeId?: string;
      themeVersion?: number;
      primaryColor?: string;
      secondaryColor?: string;
      gradientDirection?: string;
      particleType?: string;
      metadata?: Record<string, unknown>;
    },
    current?: PresetOption,
  ) {
    const localeMap = new Map(
      (current?.locales || []).map((locale) => [locale.locale, locale]),
    );

    const category = dto.category ?? current?.category;
    if (!category) {
      throw new BadRequestException('category 不能为空');
    }

    const rawNames = dto.names || {
      zh: localeMap.get('zh')?.label || '',
      en: localeMap.get('en')?.label || '',
    };
    const rawDescriptions = dto.descriptions || {
      zh: localeMap.get('zh')?.description || '',
      en: localeMap.get('en')?.description || '',
    };

    return {
      category,
      code: this.normalizePresetOptionCode(dto.code ?? current?.code),
      enabled: dto.enabled ?? current?.enabled ?? true,
      displayOrder: dto.displayOrder ?? current?.displayOrder ?? 0,
      icon: this.normalizeOptionalString(dto.icon ?? current?.icon ?? undefined, 32),
      themeId: this.normalizeOptionalString(dto.themeId ?? current?.themeId ?? undefined, 64),
      themeVersion: this.normalizeThemeVersion(dto.themeVersion ?? current?.themeVersion ?? undefined),
      primaryColor: this.normalizeColorHex(
        dto.primaryColor ?? current?.primaryColor ?? undefined,
        'primaryColor',
      ),
      secondaryColor: this.normalizeColorHex(
        dto.secondaryColor ?? current?.secondaryColor ?? undefined,
        'secondaryColor',
      ),
      gradientDirection: this.normalizeGradientDirection(
        dto.gradientDirection ?? current?.gradientDirection ?? undefined,
      ),
      particleType: this.normalizeOptionalString(
        dto.particleType ?? current?.particleType ?? undefined,
        32,
      ),
      metadata: this.normalizePlainObject(dto.metadata ?? current?.metadata ?? {}),
      locales: this.normalizePresetOptionLocales(rawNames, rawDescriptions),
    };
  }

  private serializeMoodScene(moodScene: MoodScene) {
    const localeMap = new Map(
      (moodScene.locales || []).map((locale) => [locale.locale, locale]),
    );

    return {
      id: moodScene.id,
      code: moodScene.code,
      enabled: moodScene.enabled,
      displayOrder: moodScene.displayOrder,
      emoji: moodScene.emoji || null,
      names: {
        zh: localeMap.get('zh')?.name || '',
        en: localeMap.get('en')?.name || '',
      },
      descriptions: {
        zh: localeMap.get('zh')?.description || '',
        en: localeMap.get('en')?.description || '',
      },
      defaults: moodScene.defaults || {},
      musicParams: moodScene.musicParams || {},
      metadata: moodScene.metadata || {},
      createdAt: moodScene.createdAt,
      updatedAt: moodScene.updatedAt,
    };
  }

  private async buildMoodScenePayload(
    dto: {
      code?: string;
      enabled?: boolean;
      displayOrder?: number;
      emoji?: string;
      names?: Record<string, string>;
      descriptions?: Record<string, string>;
      defaults?: Record<string, unknown>;
      musicParams?: Record<string, unknown>;
      metadata?: Record<string, unknown>;
    },
    current?: MoodScene,
  ) {
    const localeMap = new Map(
      (current?.locales || []).map((locale) => [locale.locale, locale]),
    );
    const rawNames = dto.names || {
      zh: localeMap.get('zh')?.name || '',
      en: localeMap.get('en')?.name || '',
    };
    const rawDescriptions = dto.descriptions || {
      zh: localeMap.get('zh')?.description || '',
      en: localeMap.get('en')?.description || '',
    };

    const code = this.normalizeStableCode(dto.code ?? current?.code);
    const locales = this.normalizeMoodSceneLocales(rawNames, rawDescriptions);
    const defaults = await this.normalizeMoodSceneDefaults(dto.defaults ?? current?.defaults ?? {});
    const musicParams = this.normalizeMoodSceneMusicParams(
      dto.musicParams ?? current?.musicParams ?? {},
    );

    return {
      code,
      enabled: dto.enabled ?? current?.enabled ?? true,
      displayOrder: dto.displayOrder ?? current?.displayOrder ?? 0,
      emoji: this.normalizeOptionalString(dto.emoji ?? current?.emoji ?? undefined, 16),
      defaults,
      musicParams,
      metadata: this.normalizePlainObject(dto.metadata ?? current?.metadata ?? {}),
      locales,
    };
  }

  private normalizeMoodSceneLocales(
    names: Record<string, string>,
    descriptions: Record<string, string>,
  ): Array<{ locale: SupportedLocale; name: string; description?: string | null }> {
    const locales: SupportedLocale[] = ['zh', 'en'];

    return locales.map((locale) => {
      const name = names?.[locale]?.trim();
      if (!name) {
        throw new BadRequestException(`mood scene ${locale} 名称不能为空`);
      }

      return {
        locale,
        name,
        description: descriptions?.[locale]?.trim() || null,
      };
    });
  }

  private normalizePresetOptionLocales(
    names: Record<string, string>,
    descriptions: Record<string, string>,
  ): Array<{ locale: SupportedLocale; label: string; description?: string | null }> {
    const locales: SupportedLocale[] = ['zh', 'en'];

    return locales.map((locale) => {
      const label = names?.[locale]?.trim();
      if (!label) {
        throw new BadRequestException(`preset option ${locale} 名称不能为空`);
      }

      return {
        locale,
        label,
        description: descriptions?.[locale]?.trim() || null,
      };
    });
  }

  private async normalizeMoodSceneDefaults(
    rawDefaults: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const defaults = this.normalizePlainObject(rawDefaults);
    const presetLookup = await this.loadEnabledPresetLookup([
      PresetOptionCategory.EMOTION,
      PresetOptionCategory.SCENE,
      PresetOptionCategory.STYLE,
      PresetOptionCategory.INSTRUMENT,
      PresetOptionCategory.TEMPO,
      PresetOptionCategory.WEATHER,
      PresetOptionCategory.TIME_OF_DAY,
    ]);

    const emotionType = this.normalizePresetCode(
      this.readString(defaults.emotionType),
      PresetOptionCategory.EMOTION,
      'defaults.emotionType',
      presetLookup,
    );
    const scenePreset = this.normalizePresetCode(
      this.readString(defaults.scenePreset),
      PresetOptionCategory.SCENE,
      'defaults.scenePreset',
      presetLookup,
    );
    const style = this.normalizePresetCode(
      this.readString(defaults.style),
      PresetOptionCategory.STYLE,
      'defaults.style',
      presetLookup,
    );
    const instruments = this.normalizePresetCodeArray(
      this.readStringArray(defaults.instruments),
      PresetOptionCategory.INSTRUMENT,
      'defaults.instruments',
      presetLookup,
    );
    const tempo = this.normalizePresetCode(
      this.readString(defaults.tempo),
      PresetOptionCategory.TEMPO,
      'defaults.tempo',
      presetLookup,
    );
    const weather = this.normalizePresetCode(
      this.readString(defaults.weather),
      PresetOptionCategory.WEATHER,
      'defaults.weather',
      presetLookup,
    );
    const timeOfDay = this.normalizePresetCode(
      this.readString(defaults.timeOfDay),
      PresetOptionCategory.TIME_OF_DAY,
      'defaults.timeOfDay',
      presetLookup,
    );
    const lyricLanguage = this.normalizeLyricLanguage(this.readString(defaults.lyricLanguage));

    return this.compactObject({
      emotionType,
      scenePreset,
      style,
      instruments,
      tempo,
      duration: this.normalizeDuration(this.readNumber(defaults.duration)),
      weather,
      timeOfDay,
      activity: this.normalizeOptionalString(this.readString(defaults.activity)),
      location: this.normalizeOptionalString(this.readString(defaults.location)),
      lyricLanguage,
    });
  }

  private normalizeMoodSceneMusicParams(
    rawMusicParams: Record<string, unknown>,
  ): Record<string, unknown> {
    const musicParams = this.normalizePlainObject(rawMusicParams);

    return this.compactObject({
      bpm: this.normalizeBpm(this.readNumber(musicParams.bpm)),
      key: this.normalizeOptionalString(this.readString(musicParams.key), 16),
      mode: this.normalizeMode(this.readString(musicParams.mode)),
      moodWeight: this.normalizeUnitInterval(this.readNumber(musicParams.moodWeight), 'musicParams.moodWeight'),
      complexity: this.normalizeComplexity(this.readNumber(musicParams.complexity)),
      energy: this.normalizeUnitInterval(this.readNumber(musicParams.energy), 'musicParams.energy'),
    });
  }

  private async loadEnabledPresetLookup(
    categories: PresetOptionCategory[],
  ): Promise<Record<PresetOptionCategory, Set<string>>> {
    const fallback = this.buildFallbackPresetLookup();

    try {
      const options = await this.presetOptionRepository.find({
        where: {
          category: In(categories),
          enabled: true,
        },
        select: ['category', 'code'],
      });

      if (options.length === 0) {
        return fallback;
      }

      const lookup = this.createEmptyPresetLookup();
      for (const option of options) {
        lookup[option.category].add(option.code);
      }

      for (const category of categories) {
        if (lookup[category].size === 0) {
          lookup[category] = fallback[category];
        }
      }

      return lookup;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to load preset lookup for mood scene admin, using fallback: ${message}`);
      return fallback;
    }
  }

  private buildFallbackPresetLookup(): Record<PresetOptionCategory, Set<string>> {
    const lookup = this.createEmptyPresetLookup();
    for (const seed of getDefaultPresetOptionSeeds()) {
      if (seed.enabled === false) {
        continue;
      }
      lookup[seed.category].add(seed.code);
    }
    return lookup;
  }

  private createEmptyPresetLookup(): Record<PresetOptionCategory, Set<string>> {
    return {
      [PresetOptionCategory.EMOTION]: new Set<string>(),
      [PresetOptionCategory.SCENE]: new Set<string>(),
      [PresetOptionCategory.STYLE]: new Set<string>(),
      [PresetOptionCategory.INSTRUMENT]: new Set<string>(),
      [PresetOptionCategory.TEMPO]: new Set<string>(),
      [PresetOptionCategory.WEATHER]: new Set<string>(),
      [PresetOptionCategory.TIME_OF_DAY]: new Set<string>(),
    };
  }

  private normalizePresetCode(
    value: string | undefined,
    category: PresetOptionCategory,
    fieldName: string,
    presetLookup: Record<PresetOptionCategory, Set<string>>,
  ): string | undefined {
    if (!value) {
      return undefined;
    }

    const normalized = value.trim().toLowerCase().replace(/\s+/g, '_');
    if (!presetLookup[category].has(normalized)) {
      throw new BadRequestException(`${fieldName} 无效或未启用：${value}`);
    }

    return normalized;
  }

  private normalizePresetCodeArray(
    values: string[] | undefined,
    category: PresetOptionCategory,
    fieldName: string,
    presetLookup: Record<PresetOptionCategory, Set<string>>,
  ): string[] | undefined {
    if (!values || values.length === 0) {
      return undefined;
    }

    const normalized = values.map((value) =>
      this.normalizePresetCode(value, category, fieldName, presetLookup),
    );

    return [...new Set(normalized.filter((value): value is string => Boolean(value)))];
  }

  private async replaceMoodSceneLocales(
    moodSceneId: string,
    locales: Array<{ locale: SupportedLocale; name: string; description?: string | null }>,
    manager: EntityManager,
  ): Promise<void> {
    await manager.delete(MoodSceneLocale, { moodSceneId });
    await manager.save(
      MoodSceneLocale,
      locales.map((locale) => ({
        moodSceneId,
        locale: locale.locale,
        name: locale.name,
        description: locale.description || null,
      })),
    );
  }

  private async replacePresetOptionLocales(
    presetOptionId: string,
    locales: Array<{ locale: SupportedLocale; label: string; description?: string | null }>,
    manager: EntityManager,
  ): Promise<void> {
    await manager.delete(PresetOptionLocale, { presetOptionId });
    await manager.save(
      PresetOptionLocale,
      locales.map((locale) => ({
        presetOptionId,
        locale: locale.locale,
        label: locale.label,
        shortLabel: null,
        description: locale.description || null,
      })),
    );
  }

  private async bumpPresetManifest(manager: EntityManager): Promise<void> {
    const repository = manager.getRepository(ConfigManifest);
    const manifest =
      (await repository.findOne({ where: { scope: PRESET_MANIFEST_SCOPE } })) ||
      repository.create({
        scope: PRESET_MANIFEST_SCOPE,
        version: '1.0.0',
        minAppVersion: '1.0.0',
      });

    manifest.version = this.incrementPatchVersion(manifest.version || '1.0.0');
    manifest.minAppVersion = manifest.minAppVersion || '1.0.0';
    await repository.save(manifest);
  }

  private async bumpMoodSceneManifest(manager: EntityManager): Promise<void> {
    const repository = manager.getRepository(ConfigManifest);
    const manifest =
      (await repository.findOne({ where: { scope: MOOD_SCENE_MANIFEST_SCOPE } })) ||
      repository.create({
        scope: MOOD_SCENE_MANIFEST_SCOPE,
        version: '1.0.0',
        minAppVersion: '1.0.0',
      });

    manifest.version = this.incrementPatchVersion(manifest.version || '1.0.0');
    manifest.minAppVersion = manifest.minAppVersion || '1.0.0';
    await repository.save(manifest);
  }

  private incrementPatchVersion(version: string): string {
    const parts = version.split('.').map((part) => Number(part));
    const [major, minor, patch] = [
      Number.isFinite(parts[0]) ? parts[0] : 1,
      Number.isFinite(parts[1]) ? parts[1] : 0,
      Number.isFinite(parts[2]) ? parts[2] : 0,
    ];

    return `${major}.${minor}.${patch + 1}`;
  }

  private normalizeStableCode(value?: string | null): string {
    const normalized = value?.trim().toLowerCase().replace(/\s+/g, '-');
    if (!normalized) {
      throw new BadRequestException('code 不能为空');
    }

    if (!/^[a-z0-9-]+$/.test(normalized)) {
      throw new BadRequestException('code 仅支持小写字母、数字和连字符');
    }

    return normalized;
  }

  private normalizePresetOptionCode(value?: string | null): string {
    const normalized = value?.trim().toLowerCase().replace(/\s+/g, '_');
    if (!normalized) {
      throw new BadRequestException('code 不能为空');
    }

    if (!/^[a-z0-9_-]+$/.test(normalized)) {
      throw new BadRequestException('基础预设 code 仅支持小写字母、数字、下划线和连字符');
    }

    return normalized;
  }

  private normalizeThemeVersion(value?: number | null): number | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (!Number.isFinite(value) || value < 1) {
      throw new BadRequestException('themeVersion 必须是大于等于 1 的整数');
    }

    return Math.round(value);
  }

  private normalizeColorHex(value?: string, fieldName = 'color'): string | undefined {
    const normalized = this.normalizeOptionalString(value, 16);
    if (!normalized) {
      return undefined;
    }

    if (!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(normalized)) {
      throw new BadRequestException(`${fieldName} 不是合法的 Hex 颜色值`);
    }

    return normalized;
  }

  private normalizeGradientDirection(value?: string): string | undefined {
    const normalized = this.normalizeOptionalString(value, 16);
    if (!normalized) {
      return undefined;
    }

    const match = normalized.match(/^(\d{1,3})deg$/);
    if (!match) {
      throw new BadRequestException('gradientDirection 仅支持类似 135deg 的值');
    }

    const degree = Number(match[1]);
    if (!Number.isFinite(degree) || degree < 0 || degree > 360) {
      throw new BadRequestException('gradientDirection 必须在 0deg 到 360deg 之间');
    }

    return `${degree}deg`;
  }

  private normalizeDuration(value?: number): number | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (!Number.isFinite(value) || value < 1 || value > 600) {
      throw new BadRequestException('defaults.duration 必须在 1 到 600 秒之间');
    }

    return Math.round(value);
  }

  private normalizeBpm(value?: number): number | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (!Number.isFinite(value) || value < 40 || value > 240) {
      throw new BadRequestException('musicParams.bpm 必须在 40 到 240 之间');
    }

    return Math.round(value);
  }

  private normalizeMode(value?: string): 'major' | 'minor' | undefined {
    if (!value) {
      return undefined;
    }

    const normalized = value.trim().toLowerCase();
    if (normalized === 'major' || normalized === 'minor') {
      return normalized;
    }

    throw new BadRequestException('musicParams.mode 仅支持 major 或 minor');
  }

  private normalizeLyricLanguage(value?: string): 'zh' | 'en' | undefined {
    if (!value) {
      return undefined;
    }

    if (value === 'zh' || value === 'en') {
      return value;
    }

    throw new BadRequestException('defaults.lyricLanguage 仅支持 zh 或 en');
  }

  private normalizeComplexity(value?: number): number | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (!Number.isFinite(value) || value < 1 || value > 5) {
      throw new BadRequestException('musicParams.complexity 必须在 1 到 5 之间');
    }

    return Math.round(value);
  }

  private normalizeUnitInterval(value: number | undefined, fieldName: string): number | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new BadRequestException(`${fieldName} 必须在 0 到 1 之间`);
    }

    return value;
  }

  private normalizeOptionalString(value?: string | null, maxLength?: number): string | undefined {
    const normalized = value?.trim();
    if (!normalized) {
      return undefined;
    }

    if (maxLength && normalized.length > maxLength) {
      throw new BadRequestException(`字段长度不能超过 ${maxLength}`);
    }

    return normalized;
  }

  private normalizePlainObject(value: Record<string, unknown> | undefined): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return {};
    }

    return value;
  }

  private compactObject(value: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(
      Object.entries(value).filter(([, item]) => item !== undefined && item !== null),
    );
  }

  private readString(value: unknown): string | undefined {
    return typeof value === 'string' ? value : undefined;
  }

  private readNumber(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }

  private readStringArray(value: unknown): string[] | undefined {
    if (!Array.isArray(value)) {
      return undefined;
    }

    const values = value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);

    return values.length > 0 ? values : undefined;
  }

  // ==================== 灵感值规则管理 ====================

  async updateCreditRule(code: string, amount: number): Promise<void> {
    const rule = await this.creditRuleRepository.findOne({ where: { code } });
    if (!rule) {
      throw new NotFoundException(`规则 ${code} 不存在`);
    }
    rule.amount = amount;
    await this.creditRuleRepository.save(rule);
    // Reload rules cache after update
    await this.creditsService.reloadRules();
    this.logger.log(`Updated credit rule ${code} to ${amount}`);
  }

  async reloadCreditRules(): Promise<void> {
    await this.creditsService.reloadRules();
    this.logger.log('Reloaded credit rules from database');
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
}
