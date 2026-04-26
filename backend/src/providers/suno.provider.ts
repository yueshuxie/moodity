import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  IMusicProvider,
  MusicGenerationConfig,
  MusicGenerationResult,
  GenerationStatus,
} from './music-provider.interface';
import { LLMService } from './llm/llm.service';

@Injectable()
export class SunoProvider implements IMusicProvider {
  readonly name = 'suno';
  private readonly logger = new Logger(SunoProvider.name);
  private readonly jobPromptMap = new Map<string, string>();

  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly llmService: LLMService,
  ) {
    this.apiKey = this.configService.get('SUNO_API_KEY', '');
    this.baseUrl = this.configService.get('SUNO_API_URL', 'https://api.suno.ai/v1');
  }

  async createGenerationTask(config: MusicGenerationConfig): Promise<string> {
    this.logger.log(`Creating Suno generation task: ${config.prompt.slice(0, 50)}...`);

    // 构建 Suno API 请求（使用 LLM 优化 Prompt）
    const request = await this.buildSunoRequest(config);

    const response = await fetch(`${this.baseUrl}/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Suno API error: ${response.status} - ${error}`);
    }

    const data = await response.json();
    const jobId = data.id || data.jobId;
    if (jobId && config.prompt) {
      this.jobPromptMap.set(String(jobId), config.prompt);
    }
    return jobId;
  }

  async getGenerationStatus(jobId: string): Promise<GenerationStatus> {
    const response = await fetch(`${this.baseUrl}/generation/${jobId}`, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get generation status: ${response.status}`);
    }

    const data = await response.json();

    const statusMap: Record<string, GenerationStatus['status']> = {
      pending: 'pending',
      generating: 'generating',
      processing: 'generating',
      complete: 'succeeded',
      completed: 'succeeded',
      failed: 'failed',
      error: 'failed',
    };

    return {
      jobId,
      provider: this.name,
      status: statusMap[data.status] || 'pending',
      progress: data.progress || 0,
      result: data.status === 'complete' || data.status === 'completed'
        ? await this.mapSunoResult(String(jobId), data)
        : undefined,
      error: data.error || data.errorMessage,
    };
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

      // 等待 2 秒后重试
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    throw new Error('Generation timeout');
  }

  async cancelGeneration(jobId: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/generation/${jobId}/cancel`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
      });

      return response.ok;
    } catch (error) {
      this.logger.error(`Failed to cancel generation: ${error.message}`);
      return false;
    }
  }

  estimateCost(config: MusicGenerationConfig): number {
    // Suno 定价模型
    // - 免费套餐：每月 50 首歌
    // - Pro：$10/月，每月 500 首
    // - Premier：$30/月，每月 2000 首
    // 这里简化为每首约 $0.02
    const duration = config.duration || 30;
    return Math.round((duration / 30) * 0.02 * 100) / 100;
  }

  estimateTime(config: MusicGenerationConfig): number {
    // Suno 生成时间约 30-90 秒
    const duration = config.duration || 30;
    return Math.round(30 + duration * 1.5);
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey && !!this.baseUrl;
  }

  private async buildSunoRequest(config: MusicGenerationConfig): Promise<any> {
    // 使用 LLM 优化 Prompt（如果配置了 API Key）
    const prompt = await this.llmService.optimizePrompt(
      config.prompt,
      config,
      'suno',
    );
    config.prompt = prompt;

    return {
      prompt,
      // 使用 instrumental 模式避免歌词生成
      make_instrumental: true,
      // 生成模式
      mv: 'chirp-v3-5',
      // 时长
      duration: config.duration || 30,
    };
  }

  private async mapSunoResult(
    jobId: string,
    data: any,
  ): Promise<MusicGenerationResult> {
    let audioBuffer: Buffer | undefined;
    if (data.audio_url) {
      const audioResponse = await fetch(data.audio_url);
      const arrayBuffer = await audioResponse.arrayBuffer();
      audioBuffer = Buffer.from(arrayBuffer);
    }

    const storedPrompt = jobId ? this.jobPromptMap.get(jobId) : undefined;
    if (jobId) {
      this.jobPromptMap.delete(jobId);
    }

    return {
      success: true,
      provider: this.name,
      generationPrompt: data.prompt || storedPrompt,
      audioBuffer,
      format: 'mp3',
      mimeType: 'audio/mpeg',
      duration: data.duration || 30,
      title: data.title || data.prompt?.slice(0, 50) || storedPrompt?.slice(0, 50),
      description: data.prompt || storedPrompt,
      tags: data.tags || [],
      cost: this.estimateCost({ prompt: '', duration: data.duration }),
      rawResponse: data,
    };
  }
}
