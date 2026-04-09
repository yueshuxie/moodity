import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parseBuffer } from 'music-metadata';

import {
  IMusicProvider,
  MusicGenerationConfig,
  MusicGenerationResult,
  GenerationStatus,
} from './music-provider.interface';
import {
  EmotionType,
  getEmotionLabel,
  isValidEmotionType,
} from '../common/constants/emotion.constants';
import { LLMService } from './llm/llm.service';

interface ReplicatePrediction {
  id: string;
  status: string;
  input?: Record<string, any>;
  output?: string | string[] | null;
  error?: string | null;
  metrics?: {
    predict_time?: number;
    total_time?: number;
  };
}

@Injectable()
export class MinimaxProvider implements IMusicProvider {
  readonly name = 'minimax';
  private readonly logger = new Logger(MinimaxProvider.name);
  private static readonly COST_PER_CALL_USD = 0.03;

  private readonly apiToken: string;
  private readonly baseUrl: string;
  private readonly modelVersion: string;
  private readonly jobs = new Map<string, MusicGenerationConfig>();

  constructor(
    private readonly configService: ConfigService,
    private readonly llmService: LLMService,
  ) {
    this.apiToken = this.configService.get('REPLICATE_API_TOKEN', '');
    this.baseUrl = this.configService.get('REPLICATE_API_URL', 'https://api.replicate.com/v1');
    this.modelVersion = this.configService.get(
      'MINIMAX_MODEL_VERSION',
      'cbc53896dce2877b6e6bece908b5f23ebd2629d01cbaaffb9b4507868be6201e',
    );
  }

  async createGenerationTask(config: MusicGenerationConfig): Promise<string> {
    this.ensureConfigured();

    const response = await fetch(`${this.baseUrl}/predictions`, {
      method: 'POST',
      headers: this.buildHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        version: this.modelVersion,
        input: await this.buildInput(config),
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Replicate MiniMax API error: ${response.status} - ${error}`);
    }

    const prediction = (await response.json()) as ReplicatePrediction;
    this.jobs.set(prediction.id, config);

    return prediction.id;
  }

  async getGenerationStatus(jobId: string): Promise<GenerationStatus> {
    this.ensureConfigured();

    const response = await fetch(`${this.baseUrl}/predictions/${jobId}`, {
      headers: this.buildHeaders(),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to get Replicate prediction status: ${response.status} - ${error}`);
    }

    const prediction = (await response.json()) as ReplicatePrediction;
    const status = this.mapStatus(prediction.status);

    return {
      jobId,
      provider: this.name,
      status,
      result: status === 'succeeded' ? await this.mapResult(jobId, prediction) : undefined,
      error: prediction.error || undefined,
    };
  }

  async waitForCompletion(
    jobId: string,
    timeout: number = 10 * 60 * 1000,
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
    if (!this.apiToken) {
      return false;
    }

    try {
      const response = await fetch(`${this.baseUrl}/predictions/${jobId}/cancel`, {
        method: 'POST',
        headers: this.buildHeaders(),
      });

      if (response.ok) {
        this.jobs.delete(jobId);
      }

      return response.ok;
    } catch (error) {
      this.logger.error(`Failed to cancel MiniMax generation: ${error.message}`);
      return false;
    }
  }

  estimateCost(_config: MusicGenerationConfig): number {
    return MinimaxProvider.COST_PER_CALL_USD;
  }

  estimateTime(config: MusicGenerationConfig): number {
    if (config.duration && Number.isFinite(config.duration)) {
      return Math.max(60, Math.min(240, Math.round(config.duration * 0.7)));
    }

    if (config.lyrics) {
      return 120;
    }

    return 90;
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiToken;
  }

  private async buildInput(config: MusicGenerationConfig): Promise<Record<string, unknown>> {
    let lyrics = config.lyrics?.trim();
    if (!lyrics) {
      lyrics = await this.llmService.generateMinimaxLyrics(config);
      this.logger.log('Generated fallback lyrics for MiniMax request');
    }

    if (lyrics.length < 10 || lyrics.length > 600) {
      throw new Error(
        'MiniMax music-1.5 requires advancedConfig.lyrics length between 10 and 600 characters',
      );
    }

    config.lyrics = lyrics;

    // 使用 LLM 优化 Prompt（如果配置了 API Key）
    const optimizedPrompt = await this.llmService.optimizePrompt(
      config.prompt,
      config,
      'minimax',
    );
    const normalizedPrompt = optimizedPrompt.replace(/\s+/g, ' ').trim();

    if (normalizedPrompt.length < 10) {
      throw new Error('MiniMax music-1.5 prompt must be at least 10 characters');
    }

    const input: Record<string, unknown> = {
      prompt: normalizedPrompt.slice(0, 300),
      sample_rate: config.sampleRate || 44100,
      bitrate: config.bitrate || 256000,
      format: config.audioFormat || 'mp3',
      output_format: 'url',
    };

    input.lyrics = lyrics;

    if (config.songFile) {
      input.song_file = config.songFile;
    }

    if (config.voiceFile) {
      input.voice_file = config.voiceFile;
    }

    if (config.instrumentalFile) {
      input.instrumental_file = config.instrumentalFile;
    }

    if (config.voiceId) {
      input.voice_id = config.voiceId;
    }

    if (config.instrumentalId) {
      input.instrumental_id = config.instrumentalId;
    }

    return input;
  }

  private mapStatus(status: string): GenerationStatus['status'] {
    const statusMap: Record<string, GenerationStatus['status']> = {
      starting: 'pending',
      processing: 'generating',
      succeeded: 'succeeded',
      failed: 'failed',
      canceled: 'failed',
      aborted: 'failed',
    };

    return statusMap[status] || 'pending';
  }

  private async mapResult(
    jobId: string,
    prediction: ReplicatePrediction,
  ): Promise<MusicGenerationResult> {
    const outputUrl = this.getOutputUrl(prediction.output);

    if (!outputUrl) {
      throw new Error('Replicate MiniMax output URL is empty');
    }

    const audioResponse = await fetch(outputUrl);
    if (!audioResponse.ok) {
      throw new Error(`Failed to download MiniMax audio: ${audioResponse.status}`);
    }

    const arrayBuffer = await audioResponse.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);
    const config = this.jobs.get(jobId);
    const prompt = String(prediction.input?.prompt || config?.prompt || '');
    const lyrics = typeof prediction.input?.lyrics === 'string' ? prediction.input.lyrics : config?.lyrics;
    const mimeType = audioResponse.headers.get('content-type') || 'audio/mpeg';
    const format = mimeType.includes('wav') ? 'wav' : 'mp3';
    const actualDuration = await this.readActualDuration(audioBuffer, mimeType);

    this.jobs.delete(jobId);

    return {
      success: true,
      provider: this.name,
      audioBuffer,
      format,
      mimeType,
      duration: actualDuration ?? this.estimateOutputDuration(config, lyrics),
      title: this.generateTitle(config, prompt),
      description: prompt,
      lyrics,
      tags: this.extractTags(config, prompt),
      cost: this.estimateCost(config || { prompt: '' }),
      rawResponse: prediction,
    };
  }

  private getOutputUrl(output: ReplicatePrediction['output']): string | undefined {
    if (typeof output === 'string') {
      return output;
    }

    if (Array.isArray(output)) {
      const first = output.find((item) => typeof item === 'string');
      return typeof first === 'string' ? first : undefined;
    }

    return undefined;
  }

  private async readActualDuration(
    audioBuffer: Buffer,
    mimeType: string,
  ): Promise<number | undefined> {
    try {
      const metadata = await parseBuffer(audioBuffer, {
        mimeType,
        size: audioBuffer.length,
      });
      const seconds = metadata.format.duration;

      if (seconds && Number.isFinite(seconds) && seconds > 0) {
        return Math.max(1, Math.round(seconds));
      }
    } catch (error: any) {
      this.logger.warn(`Failed to parse MiniMax audio duration: ${error.message}`);
    }

    return undefined;
  }

  private estimateOutputDuration(
    config: MusicGenerationConfig | undefined,
    lyrics?: string,
  ): number {
    if (lyrics) {
      const lineCount = lyrics.split('\n').filter(Boolean).length;
      const lineBasedEstimate =
        lineCount >= 10 ? 240 : lineCount >= 8 ? 180 : lineCount >= 6 ? 120 : 60;

      if (config?.duration && Number.isFinite(config.duration)) {
        return Math.min(Math.round(config.duration), lineBasedEstimate);
      }

      return lineBasedEstimate;
    }

    if (config?.duration && Number.isFinite(config.duration)) {
      return Math.min(Math.round(config.duration), 180);
    }

    return 60;
  }

  private generateTitle(
    config: MusicGenerationConfig | undefined,
    prompt: string,
  ): string {
    if (config?.emotionTag) {
      return `${this.getEmotionTitleLabel(config.emotionTag)}之歌`;
    }

    const cleanPrompt = prompt.replace(/\s+/g, ' ').trim();
    return cleanPrompt.slice(0, 20) || 'MiniMax 音乐';
  }

  private extractTags(
    config: MusicGenerationConfig | undefined,
    prompt: string,
  ): string[] {
    const tags: string[] = [];

    if (config?.emotionTag) {
      tags.push(config.emotionTag);
    }

    if (config?.scenePreset) {
      tags.push(config.scenePreset);
    }

    if (config?.style) {
      tags.push(config.style);
    }

    const keywords = prompt.match(/[\u4e00-\u9fa5]{2,4}/g) || [];
    tags.push(...keywords.slice(0, 3));

    return [...new Set(tags)];
  }

  private ensureConfigured(): void {
    if (!this.apiToken) {
      throw new Error('REPLICATE_API_TOKEN is not configured');
    }
  }

  private getEmotionTitleLabel(emotionTag: string): string {
    if (isValidEmotionType(emotionTag)) {
      return getEmotionLabel(emotionTag as EmotionType, 'zh');
    }

    return emotionTag;
  }

  private buildHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiToken}`,
      ...extraHeaders,
    };
  }
}
