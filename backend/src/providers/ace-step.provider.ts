import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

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
export class AceStepProvider implements IMusicProvider {
  readonly name = 'acestep';
  private readonly logger = new Logger(AceStepProvider.name);
  private static readonly COST_PER_CALL_USD = 0.01;

  private readonly apiToken: string;
  private readonly baseUrl: string;
  private readonly modelVersion: string;
  private readonly jobs = new Map<string, MusicGenerationConfig>();

  constructor(
    private readonly configService: ConfigService,
    private readonly llmService: LLMService,
  ) {
    this.apiToken = this.configService.get('REPLICATE_API_TOKEN', '');
    this.baseUrl = this.configService.get(
      'REPLICATE_API_URL',
      'https://api.replicate.com/v1',
    );
    this.modelVersion = this.configService.get(
      'ACESTEP_MODEL_VERSION',
      '280fc4f9ee507577f880a167f639c02622421d8fecf492454320311217b688f1',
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
      throw new Error(`Replicate ACE-Step API error: ${response.status} - ${error}`);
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
      throw new Error(
        `Failed to get Replicate ACE-Step prediction status: ${response.status} - ${error}`,
      );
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
      this.logger.error(`Failed to cancel ACE-Step generation: ${error.message}`);
      return false;
    }
  }

  estimateCost(config: MusicGenerationConfig): number {
    void config;
    return AceStepProvider.COST_PER_CALL_USD;
  }

  estimateTime(config: MusicGenerationConfig): number {
    const duration = config.duration || 60;
    return Math.round(15 + duration * 0.45);
  }

  async isAvailable(): Promise<boolean> {
    return !!this.apiToken && !!this.modelVersion;
  }

  private async buildInput(config: MusicGenerationConfig): Promise<Record<string, unknown>> {
    const optimizedPrompt = await this.llmService.optimizePrompt(
      config.prompt,
      config,
      'acestep',
    );
    const tags = this.normalizeTags(optimizedPrompt);
    config.prompt = tags;
    const duration = this.normalizeDuration(config.duration);

    const input: Record<string, unknown> = {
      tags,
      lyrics: config.lyrics?.trim() || '[instrumental]',
      duration,
      number_of_steps: this.normalizeNumberOfSteps(config.numberOfSteps),
      seed: Number.isInteger(config.seed) ? config.seed : -1,
      scheduler: config.scheduler || 'euler',
      guidance_type: config.guidanceType || 'apg',
      granularity_scale: config.granularityScale ?? 10,
      guidance_interval: config.guidanceInterval ?? 0.5,
      guidance_interval_decay: config.guidanceIntervalDecay ?? 0,
      guidance_scale: config.guidanceScale ?? 15,
      min_guidance_scale: config.minGuidanceScale ?? 3,
      tag_guidance_scale: config.tagGuidanceScale ?? 0,
      lyric_guidance_scale: config.lyricGuidanceScale ?? 0,
    };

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
      throw new Error('Replicate ACE-Step output URL is empty');
    }

    const audioResponse = await fetch(outputUrl);
    if (!audioResponse.ok) {
      throw new Error(`Failed to download ACE-Step audio: ${audioResponse.status}`);
    }

    const arrayBuffer = await audioResponse.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);
    const config = this.jobs.get(jobId);
    const tags = String(prediction.input?.tags || config?.prompt || '');
    const lyrics =
      typeof prediction.input?.lyrics === 'string'
        ? prediction.input.lyrics
        : config?.lyrics;
    const mimeType = audioResponse.headers.get('content-type') || 'audio/mpeg';
    const format = mimeType.includes('wav') ? 'wav' : 'mp3';

    this.jobs.delete(jobId);

    return {
      success: true,
      provider: this.name,
      audioBuffer,
      format,
      mimeType,
      duration: this.estimateOutputDuration(config, prediction.input?.duration),
      title: this.generateTitle(config, tags),
      generationPrompt: String(prediction.input?.tags || config?.prompt || tags),
      description: tags,
      lyrics:
        lyrics && lyrics !== '[instrumental]' && lyrics !== '[inst]'
          ? lyrics
          : undefined,
      tags: this.extractTags(config, tags, lyrics),
      cost: this.estimateCost(config || { prompt: '', duration: prediction.input?.duration }),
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

  private estimateOutputDuration(
    config: MusicGenerationConfig | undefined,
    rawDuration?: unknown,
  ): number {
    if (typeof rawDuration === 'number' && Number.isFinite(rawDuration)) {
      return rawDuration;
    }

    if (config?.duration) {
      return config.duration;
    }

    return 60;
  }

  private generateTitle(
    config: MusicGenerationConfig | undefined,
    tags: string,
  ): string {
    if (config?.emotionTag) {
      return `${this.getEmotionTitleLabel(config.emotionTag)}旋律`;
    }

    const cleanTags = tags.replace(/\s+/g, ' ').trim();
    return cleanTags.slice(0, 20) || 'ACE-Step 音乐';
  }

  private extractTags(
    config: MusicGenerationConfig | undefined,
    tags: string,
    lyrics?: string,
  ): string[] {
    const extractedTags: string[] = [];

    if (config?.emotionTag) {
      extractedTags.push(config.emotionTag);
    }

    if (config?.scenePreset) {
      extractedTags.push(config.scenePreset);
    }

    if (config?.style) {
      extractedTags.push(config.style);
    }

    if (config?.instruments?.length) {
      extractedTags.push(...config.instruments);
    }

    extractedTags.push(
      ...tags
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 6),
    );

    if (!lyrics || lyrics === '[instrumental]' || lyrics === '[inst]') {
      extractedTags.push('instrumental');
    }

    return [...new Set(extractedTags)];
  }

  private normalizeTags(prompt: string): string {
    const tags = prompt.replace(/\s+/g, ' ').trim();

    if (tags.length < 10) {
      throw new Error('ACE-Step tags prompt must be at least 10 characters');
    }

    return tags.slice(0, 320);
  }

  private normalizeDuration(duration?: number): number {
    if (duration === undefined || duration === null) {
      return 60;
    }

    if (!Number.isFinite(duration)) {
      throw new Error('ACE-Step duration must be a number');
    }

    if (duration < 1 || duration > 240) {
      throw new Error('ACE-Step duration must be between 1 and 240 seconds');
    }

    return Math.round(duration);
  }

  private normalizeNumberOfSteps(numberOfSteps?: number): number {
    if (numberOfSteps === undefined || numberOfSteps === null) {
      return 60;
    }

    if (!Number.isFinite(numberOfSteps)) {
      throw new Error('ACE-Step number_of_steps must be a number');
    }

    if (numberOfSteps < 10 || numberOfSteps > 200) {
      throw new Error('ACE-Step number_of_steps must be between 10 and 200');
    }

    return Math.round(numberOfSteps);
  }

  private getEmotionTitleLabel(emotionTag: string): string {
    if (isValidEmotionType(emotionTag)) {
      return getEmotionLabel(emotionTag as EmotionType, 'zh');
    }

    return emotionTag;
  }

  private ensureConfigured(): void {
    if (!this.apiToken) {
      throw new Error('REPLICATE_API_TOKEN is not configured');
    }
  }

  private buildHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiToken}`,
      ...extraHeaders,
    };
  }
}
