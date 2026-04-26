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
export class UdioProvider implements IMusicProvider {
  readonly name = 'udio';
  private readonly logger = new Logger(UdioProvider.name);
  private readonly jobPromptMap = new Map<string, string>();

  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly llmService: LLMService,
  ) {
    this.apiKey = this.configService.get('UDIO_API_KEY', '');
    this.baseUrl = this.configService.get('UDIO_API_URL', 'https://api.udio.com/v1');
  }

  async createGenerationTask(config: MusicGenerationConfig): Promise<string> {
    this.logger.log(`Creating Udio generation task: ${config.prompt.slice(0, 50)}...`);

    // 构建 Udio API 请求（使用 LLM 优化 Prompt）
    const request = await this.buildUdioRequest(config);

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
      throw new Error(`Udio API error: ${response.status} - ${error}`);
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
      queued: 'pending',
      processing: 'generating',
      rendering: 'generating',
      complete: 'succeeded',
      failed: 'failed',
    };

    return {
      jobId,
      provider: this.name,
      status: statusMap[data.status] || 'pending',
      progress: data.progress || 0,
      result: data.status === 'complete'
        ? await this.mapUdioResult(String(jobId), data)
        : undefined,
      error: data.error,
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

      await new Promise((resolve) => setTimeout(resolve, 3000));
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
    // Udio 定价模型
    const duration = config.duration || 30;
    return Math.round((duration / 30) * 0.03 * 100) / 100;
  }

  estimateTime(config: MusicGenerationConfig): number {
    const duration = config.duration || 30;
    return Math.round(40 + duration * 2);
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiKey && !!this.baseUrl;
  }

  private async buildUdioRequest(config: MusicGenerationConfig): Promise<any> {
    // 使用 LLM 优化 Prompt（如果配置了 API Key）
    const prompt = await this.llmService.optimizePrompt(
      config.prompt,
      config,
      'udio',
    );
    config.prompt = prompt;

    return {
      prompt,
      seed: Math.floor(Math.random() * 1000000),
      generation_quality: 'standard',
      generation_duration: config.duration || 30,
    };
  }

  private async mapUdioResult(
    jobId: string,
    data: any,
  ): Promise<MusicGenerationResult> {
    let audioBuffer: Buffer | undefined;

    if (data.song_path || data.audio_url) {
      const audioUrl = data.song_path || data.audio_url;
      const audioResponse = await fetch(audioUrl);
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
      duration: data.song_duration || data.duration || 30,
      title: data.song_name || data.title || storedPrompt?.slice(0, 50),
      description: data.prompt || storedPrompt,
      tags: data.tags || [],
      cost: this.estimateCost({ prompt: '', duration: data.song_duration }),
      rawResponse: data,
    };
  }
}
