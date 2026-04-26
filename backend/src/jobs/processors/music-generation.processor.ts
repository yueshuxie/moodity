import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger, forwardRef, Inject } from '@nestjs/common';
import { Job } from 'bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';

import {
  MusicGenerationJob,
  GenerationJobStatus,
} from '../../modules/music/entities/music-generation-job.entity';
import { Music, MusicVisibility, ModerationStatus } from '../../modules/music/entities/music.entity';
import { MusicGenerationConfig } from '../../providers/music-provider.interface';
import { MusicProviderFactory } from '../../providers/music-provider.factory';
import { LLMService } from '../../providers/llm/llm.service';
import { PromptBuilderService } from '../../modules/music/services/prompt-builder.service';
import { StorageService } from '../../modules/storage/storage.service';
import { CreditsService } from '../../modules/credits/credits.service';
import {
  EmotionType,
  ScenePreset,
  getEmotionLabel,
  isValidEmotionType,
  normalizeScenePresetCode,
} from '../../common/constants/emotion.constants';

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

@Processor('music-generation', {
  concurrency: 5,
  limiter: {
    max: 10,
    duration: 60000,
  },
})
export class MusicGenerationProcessor extends WorkerHost {
  private readonly logger = new Logger(MusicGenerationProcessor.name);

  constructor(
    @InjectRepository(MusicGenerationJob)
    private readonly jobRepository: Repository<MusicGenerationJob>,
    @InjectRepository(Music)
    private readonly musicRepository: Repository<Music>,
    private readonly providerFactory: MusicProviderFactory,
    private readonly llmService: LLMService,
    private readonly promptBuilder: PromptBuilderService,
    private readonly storageService: StorageService,
    private readonly dataSource: DataSource,
    @Inject(forwardRef(() => CreditsService))
    private readonly creditsService: CreditsService,
  ) {
    super();
  }

  async process(job: Job<MusicGenerationJobData>): Promise<any> {
    const {
      jobId,
      userId,
      prompt,
      moodSceneId,
      emotionTag,
      scenePreset,
      advancedConfig,
      resolvedConfig,
    } = job.data;

    this.logger.log(
      `Processing music generation job: ${jobId}${moodSceneId ? ` (moodScene=${moodSceneId})` : ''}`,
    );

    // 获取任务记录
    const generationJob = await this.jobRepository.findOne({
      where: { id: jobId },
    });

    if (!generationJob) {
      throw new Error(`Generation job not found: ${jobId}`);
    }

    let uploadedStorageKey: string | null = null;

    try {
      // 更新状态为 GENERATING
      await this.updateJobStatus(generationJob, GenerationJobStatus.GENERATING);
      generationJob.startedAt = new Date();
      await this.jobRepository.save(generationJob);

      // 调用 AI 音乐生成 Provider
      const generationConfig: MusicGenerationConfig = resolvedConfig
        ? {
            prompt,
            ...resolvedConfig,
          }
        : {
            prompt,
            emotionTag,
            scenePreset,
            ...advancedConfig,
          };

      const modelInputPrompt = (generationConfig.prompt || '').trim();
      const modelInputLyrics = (generationConfig.lyrics || '').trim();

      const result = await this.providerFactory.generate(generationConfig);
      const finalPrompt = (result.generationPrompt || modelInputPrompt).trim();
      const finalLyrics = (result.lyrics?.trim() || modelInputLyrics || '').trim() || null;

      generationJob.provider = result.provider;
      generationJob.providerResponse = result.rawResponse;
      generationJob.generationPrompt = finalPrompt;
      generationJob.aiInputs = result.aiInputs || null;

      if (finalLyrics) {
        generationJob.advancedConfig = {
          ...(generationJob.advancedConfig || advancedConfig || {}),
          lyrics: finalLyrics,
        };
        generationJob.resolvedConfig = {
          ...(generationJob.resolvedConfig || resolvedConfig || {}),
          lyrics: finalLyrics,
        };
      }

      if (result.success === false) {
        throw new Error(
          result.error || `${result.provider} music generation failed`,
        );
      }

      // 更新状态为 UPLOADING
      await this.updateJobStatus(generationJob, GenerationJobStatus.UPLOADING);

      // 上传音频到对象存储
      if (!result.audioBuffer || result.audioBuffer.length === 0) {
        throw new Error(
          result.error || 'Generated audio buffer is empty',
        );
      }

      const uploadResult = await this.storageService.uploadAudio(
        result.audioBuffer,
        `${jobId}.${result.format || 'mp3'}`,
        result.mimeType || 'audio/mpeg',
      );
      uploadedStorageKey = uploadResult.key;

      // 规范化情绪标签 (转换为英文枚举)
      const normalizedEmotionType = this.normalizeEmotionType(generationConfig.emotionTag || emotionTag);
      const normalizedScenePreset = this.normalizeScenePreset(
        generationConfig.scenePreset || scenePreset,
      );
      const resolvedTitle = await this.resolveMusicTitle(
        result.title,
        generationConfig,
        prompt,
        finalLyrics || undefined,
        normalizedEmotionType,
        normalizedScenePreset,
      );
      const persistedResolvedConfig = this.buildPersistedResolvedConfig(
        generationConfig,
        finalLyrics || undefined,
      );

      const savedMusic = await this.dataSource.transaction(async (manager) => {
        const transactionalMusicRepository = manager.getRepository(Music);
        const transactionalJobRepository = manager.getRepository(MusicGenerationJob);

        const music = transactionalMusicRepository.create({
          authorId: userId,
          title: resolvedTitle,
          description: prompt,
          generationPrompt: finalPrompt,
          lyrics: finalLyrics,
          tags: this.generateTags(prompt, normalizedEmotionType, normalizedScenePreset),
          duration: result.duration,
          audioUrl: uploadResult.url,
          cdnUrl: uploadResult.cdnUrl,
          storageKey: uploadResult.key,
          visibility: MusicVisibility.PRIVATE,
          moderationStatus: ModerationStatus.NORMAL,
          emotionType: normalizedEmotionType,
          scenePreset: normalizedScenePreset,
          moodSceneId: moodSceneId || generationJob.moodSceneId,
          style: generationConfig.style,
          resolvedConfig: persistedResolvedConfig || null,
          themeId: this.generateThemeId(normalizedEmotionType),
          themeVersion: 1,
          visualSeed: this.generateVisualSeed(),
          particleType: 'default',
          emotionTag: normalizedEmotionType,
          generationJobId: jobId,
          provider: result.provider,
          generationCost: result.cost,
        });

        const persistedMusic = await transactionalMusicRepository.save(music);

        await this.creditsService.spendCreditsForMusic(
          userId,
          {
            generationJobId: jobId,
            musicId: persistedMusic.id,
          },
          manager,
        );

        await transactionalJobRepository.update(
          { id: generationJob.id },
          {
            musicId: persistedMusic.id,
            status: GenerationJobStatus.SUCCEEDED,
            moodSceneId: moodSceneId || generationJob.moodSceneId,
            resolvedConfig: persistedResolvedConfig || null,
            cost: result.cost ?? 0,
            generationPrompt: finalPrompt,
            durationMs: Date.now() - generationJob.createdAt.getTime(),
            completedAt: new Date(),
          },
        );

        return persistedMusic;
      });

      // 奖励推荐人
      try {
        await this.creditsService.rewardReferrer(userId);
      } catch (error) {
        this.logger.warn(`Failed to reward referrer for user ${userId}: ${error.message}`);
      }

      this.logger.log(`Music generation job completed: ${jobId}, musicId: ${savedMusic.id}`);

      return {
        success: true,
        musicId: savedMusic.id,
      };
    } catch (error) {
      this.logger.error(`Music generation job failed: ${jobId}`, error);

      generationJob.status = GenerationJobStatus.FAILED;
      generationJob.errorMessage = error.message;
      generationJob.completedAt = new Date();
      await this.jobRepository.save(generationJob);

      if (uploadedStorageKey) {
        try {
          await this.storageService.deleteFile(uploadedStorageKey);
        } catch (cleanupError) {
          this.logger.warn(
            `Failed to cleanup uploaded audio for job ${jobId}: ${cleanupError.message}`,
          );
        }
      }

      throw error;
    }
  }

  @OnWorkerEvent('active')
  onActive(job: Job<MusicGenerationJobData>) {
    this.logger.debug(`Job ${job.id} is now active`);
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<MusicGenerationJobData>) {
    this.logger.debug(`Job ${job.id} has completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<MusicGenerationJobData>, error: Error) {
    this.logger.error(`Job ${job.id} failed: ${error.message}`);
  }

  private async updateJobStatus(
    job: MusicGenerationJob,
    status: GenerationJobStatus,
  ): Promise<void> {
    job.status = status;
    await this.jobRepository.save(job);
  }

  private generateTitle(prompt: string, emotionType?: EmotionType): string {
    if (emotionType) {
      return `${getEmotionLabel(emotionType, 'zh')}的旋律`;
    }
    // 从 prompt 中提取前 10 个字符作为标题
    const cleanPrompt = prompt.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '');
    return cleanPrompt.slice(0, 10) || '情绪音乐';
  }

  private async resolveMusicTitle(
    providerTitle: string | undefined,
    config: MusicGenerationConfig,
    prompt: string,
    lyrics: string | undefined,
    emotionType?: EmotionType,
    scenePreset?: ScenePreset,
  ): Promise<string> {
    const normalizedTitle = this.normalizeMusicTitle(providerTitle);
    const titleConfig: MusicGenerationConfig = {
      ...config,
      prompt,
      emotionTag: emotionType || config.emotionTag,
      scenePreset: scenePreset || config.scenePreset,
      lyrics,
    };

    if (normalizedTitle && !this.llmService.isGenericSongTitle(normalizedTitle)) {
      return normalizedTitle;
    }

    try {
      return await this.llmService.generateSongTitle(titleConfig, lyrics);
    } catch (error: any) {
      this.logger.warn(`Failed to generate refined music title: ${error.message}`);
      return this.promptBuilder.buildSongTitle(titleConfig, lyrics);
    }
  }

  private normalizeMusicTitle(title: string | undefined): string | null {
    if (!title) {
      return null;
    }

    const normalized = title
      .trim()
      .replace(/^[\s"'“”‘’《》「」]+|[\s"'“”‘’《》「」。！？!?.,:;]+$/g, '');

    return normalized || null;
  }

  private generateTags(
    prompt: string,
    emotionType?: EmotionType,
    scenePreset?: ScenePreset,
  ): string[] {
    const tags: string[] = [];

    if (emotionType) {
      tags.push(emotionType);
      tags.push(getEmotionLabel(emotionType, 'zh'));
    }

    if (scenePreset) {
      tags.push(scenePreset);
    }

    // 简单的关键词提取
    const keywords = prompt.match(/[\u4e00-\u9fa5]{2,4}/g) || [];
    tags.push(...keywords.slice(0, 3));

    return [...new Set(tags)];
  }

  private buildPersistedResolvedConfig(
    config: MusicGenerationConfig,
    lyrics?: string,
  ): Record<string, unknown> | undefined {
    const resolved = {
      emotionTag: config.emotionTag,
      scenePreset: config.scenePreset,
      style: config.style,
      instruments: config.instruments,
      vocalStyle: config.vocalStyle,
      tempo: config.tempo,
      duration: config.duration,
      bpm: config.bpm,
      key: config.key,
      mode: config.mode,
      energy: config.energy,
      complexity: config.complexity,
      moodWeight: config.moodWeight,
      lyrics,
      weather: config.weather,
      timeOfDay: config.timeOfDay,
      activity: config.activity,
      location: config.location,
      lyricLanguage: config.lyricLanguage,
    };

    const entries = Object.entries(resolved).filter(([, value]) => value !== undefined);
    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  }

  /**
   * 规范化情绪标签为英文枚举
   */
  private normalizeEmotionType(emotionTag?: string): EmotionType | undefined {
    if (!emotionTag) return undefined;

    // 如果已经是有效的英文枚举
    if (isValidEmotionType(emotionTag)) {
      return emotionTag as EmotionType;
    }

    // 中文到英文的映射
    const chineseToEnglish: Record<string, EmotionType> = {
      '快乐': EmotionType.HAPPY,
      '平静': EmotionType.CALM,
      '伤感': EmotionType.SAD,
      '悲伤': EmotionType.SAD,
      '孤独': EmotionType.SAD,
      '活力': EmotionType.ENERGETIC,
      '兴奋': EmotionType.ENERGETIC,
      '浪漫': EmotionType.ROMANTIC,
      '思念': EmotionType.ROMANTIC,
      '忧郁': EmotionType.MELANCHOLY,
      '失眠': EmotionType.MELANCHOLY,
      '希望': EmotionType.HOPEFUL,
      '治愈': EmotionType.HOPEFUL,
      '焦虑': EmotionType.ANXIOUS,
      '愤怒': EmotionType.ANGRY,
      '自信': EmotionType.CONFIDENT,
      '热血': EmotionType.PASSIONATE,
      '伤心': EmotionType.HEARTBROKEN,
      '释然': EmotionType.RELIEVED,
      '怀旧': EmotionType.NOSTALGIC,
      '甜蜜': EmotionType.SWEET,
      '暗黑': EmotionType.DARK,
      '破碎感': EmotionType.BROKEN,
    };

    return chineseToEnglish[emotionTag] || undefined;
  }

  /**
   * 规范化场景预设为英文枚举
   */
  private normalizeScenePreset(scenePreset?: string): ScenePreset | undefined {
    return normalizeScenePresetCode(scenePreset);
  }

  /**
   * 根据情绪类型生成主题ID
   */
  private generateThemeId(emotionType?: EmotionType): string {
    if (!emotionType) return 'default';
    return `emotion-${emotionType}`;
  }

  /**
   * 生成确定性视觉种子
   */
  private generateVisualSeed(): number {
    return Math.floor(Math.random() * 2147483647); // 32-bit signed int max
  }
}
