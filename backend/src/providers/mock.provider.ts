import { Injectable, Logger } from '@nestjs/common';
import {
  EmotionType,
  getEmotionLabel,
  isValidEmotionType,
} from '../common/constants/emotion.constants';

import {
  IMusicProvider,
  MusicGenerationConfig,
  MusicGenerationResult,
  GenerationStatus,
} from './music-provider.interface';

/**
 * Mock Provider - 用于开发和测试
 * 生成模拟音频数据，不调用真实 API
 */
@Injectable()
export class MockProvider implements IMusicProvider {
  readonly name = 'mock';
  private readonly logger = new Logger(MockProvider.name);

  // 存储任务状态（生产环境应该使用 Redis）
  private readonly jobs = new Map<string, GenerationStatus>();

  async createGenerationTask(config: MusicGenerationConfig): Promise<string> {
    const jobId = `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    this.logger.log(`Creating mock generation task: ${jobId}`);

    this.jobs.set(jobId, {
      jobId,
      provider: this.name,
      status: 'pending',
      progress: 0,
    });

    // 模拟异步生成过程
    this.simulateGeneration(jobId, config);

    return jobId;
  }

  async getGenerationStatus(jobId: string): Promise<GenerationStatus> {
    const status = this.jobs.get(jobId);

    if (!status) {
      throw new Error(`Job not found: ${jobId}`);
    }

    return status;
  }

  async waitForCompletion(
    jobId: string,
    timeout: number = 5 * 60 * 1000,
  ): Promise<MusicGenerationResult> {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const status = await this.getGenerationStatus(jobId);

      if (status.status === 'succeeded' && status.result) {
        return status.result;
      }

      if (status.status === 'failed') {
        throw new Error(status.error || 'Generation failed');
      }

      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    throw new Error('Generation timeout');
  }

  async cancelGeneration(jobId: string): Promise<boolean> {
    const status = this.jobs.get(jobId);

    if (status && status.status === 'pending') {
      this.jobs.set(jobId, {
        ...status,
        status: 'failed',
        error: 'Cancelled by user',
      });
      return true;
    }

    return false;
  }

  estimateCost(config: MusicGenerationConfig): number {
    return 0; // Mock 不收费
  }

  estimateTime(config: MusicGenerationConfig): number {
    return 3; // Mock 立即完成
  }

  async isAvailable(): Promise<boolean> {
    return true; // Mock 始终可用
  }

  /**
   * 模拟生成过程
   */
  private async simulateGeneration(
    jobId: string,
    config: MusicGenerationConfig,
  ): Promise<void> {
    const duration = config.duration || 30;

    // 模拟生成延迟（1-3 秒）
    const generationTime = 1000 + Math.random() * 2000;

    // 阶段 1：开始生成
    await this.sleep(200);
    this.jobs.set(jobId, {
      ...this.jobs.get(jobId)!,
      status: 'generating',
      progress: 10,
    });

    // 阶段 2：生成中
    await this.sleep(generationTime * 0.5);
    this.jobs.set(jobId, {
      ...this.jobs.get(jobId)!,
      progress: 50,
    });

    // 阶段 3：生成完成
    await this.sleep(generationTime * 0.5);

    // 生成模拟音频（实际是静音数据）
    const audioBuffer = this.generateSilentAudio(duration);

    const result: MusicGenerationResult = {
      success: true,
      provider: this.name,
      generationPrompt: config.prompt,
      audioBuffer,
      format: 'mp3',
      mimeType: 'audio/mpeg',
      duration,
      title: this.generateTitle(config),
      description: config.prompt,
      lyrics: config.lyrics,
      tags: this.extractTags(config),
      cost: 0,
    };

    this.jobs.set(jobId, {
      jobId,
      provider: this.name,
      status: 'succeeded',
      progress: 100,
      result,
    });

    this.logger.log(`Mock generation completed: ${jobId}`);
  }

  /**
   * 生成静音音频数据
   */
  private generateSilentAudio(durationSeconds: number): Buffer {
    // 创建一个最小的 MP3 帧头 + 静音数据
    // 这是一个简化的实现，实际应该生成有效的 MP3 数据
    const sampleRate = 44100;
    const channels = 2;
    const samples = sampleRate * durationSeconds;

    // 简化：返回一个包含 ID3 标签的最小 MP3 结构
    const id3Header = Buffer.from([
      0x49, 0x44, 0x33, // "ID3"
      0x04, 0x00,       // Version 2.4
      0x00,             // Flags
      0x00, 0x00, 0x00, 0x00, // Size
    ]);

    // MP3 帧同步字 + 基本头信息（简化）
    const mp3FrameHeader = Buffer.from([
      0xff, 0xfb,       // Frame sync + MPEG Audio Layer 3
      0x90,             // Bitrate index (128 kbps) + sampling rate (44100)
      0x00,             // Padding + private + channel mode
    ]);

    // 静音数据（简化）
    const silentData = Buffer.alloc(Math.min(1024, samples * 4), 0);

    return Buffer.concat([id3Header, mp3FrameHeader, silentData]);
  }

  private generateTitle(config: MusicGenerationConfig): string {
    if (config.emotionTag) {
      const emotionLabel = this.getEmotionTitleLabel(config.emotionTag);
      const templates = [
        `${emotionLabel}的旋律`,
        `${emotionLabel}时刻`,
        `${emotionLabel}之音`,
      ];
      return templates[Math.floor(Math.random() * templates.length)];
    }
    return '情绪音乐';
  }

  private extractTags(config: MusicGenerationConfig): string[] {
    const tags: string[] = [];

    if (config.emotionTag) {
      tags.push(config.emotionTag);
    }

    if (config.scenePreset) {
      tags.push(config.scenePreset);
    }

    // 从 prompt 中提取关键词
    const keywords = config.prompt.match(/[\u4e00-\u9fa5]{2,4}/g) || [];
    tags.push(...keywords.slice(0, 3));

    return [...new Set(tags)];
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private getEmotionTitleLabel(emotionTag: string): string {
    if (isValidEmotionType(emotionTag)) {
      return getEmotionLabel(emotionTag as EmotionType, 'zh');
    }

    return emotionTag;
  }
}
