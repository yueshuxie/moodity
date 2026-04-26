import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  IMusicProvider,
  MusicGenerationAIInputs,
  MusicGenerationConfig,
  MusicGenerationResult,
} from './music-provider.interface';
import { SunoProvider } from './suno.provider';
import { UdioProvider } from './udio.provider';
import { MinimaxProvider } from './minimax.provider';
import { AceStepProvider } from './ace-step.provider';
import { MockProvider } from './mock.provider';

export type ProviderType = 'suno' | 'udio' | 'minimax' | 'acestep' | 'mock' | 'auto';

@Injectable()
export class MusicProviderFactory {
  private readonly logger = new Logger(MusicProviderFactory.name);
  private readonly providers: Map<string, IMusicProvider>;
  private readonly defaultProvider: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly sunoProvider: SunoProvider,
    private readonly udioProvider: UdioProvider,
    private readonly minimaxProvider: MinimaxProvider,
    private readonly aceStepProvider: AceStepProvider,
    private readonly mockProvider: MockProvider,
  ) {
    this.providers = new Map<string, IMusicProvider>([
      ['suno', sunoProvider],
      ['udio', udioProvider],
      ['acestep', aceStepProvider],
      ['minimax', minimaxProvider],
      ['mock', mockProvider],
    ]);

    this.defaultProvider = this.configService.get('MUSIC_PROVIDER', 'mock');
    this.logger.log(`Default music provider: ${this.defaultProvider}`);
  }

  /**
   * 获取指定的 Provider
   */
  async getProvider(type?: ProviderType): Promise<IMusicProvider> {
    const providerType = type || this.defaultProvider || 'mock';

    if (providerType === 'auto') {
      return this.selectBestProvider();
    }

    const provider = this.providers.get(providerType);
    if (!provider) {
      throw new Error(`Unknown music provider: ${providerType}`);
    }

    return provider;
  }

  /**
   * 自动选择最佳 Provider
   */
  private async selectBestProvider(): Promise<IMusicProvider> {
    // 按优先级尝试
    const priority = ['suno', 'udio', 'acestep', 'minimax', 'mock'];

    for (const name of priority) {
      const provider = this.providers.get(name);
      if (!provider) {
        continue;
      }

      try {
        if (await provider.isAvailable()) {
          return provider;
        }
      } catch (error) {
        this.logger.warn(
          `Provider availability check failed: ${name}, error: ${error.message}`,
        );
      }
    }

    // 降级到 mock
    this.logger.warn('No music provider available, falling back to mock');
    return this.providers.get('mock')!;
  }

  /**
   * 生成音乐（使用指定或默认 Provider）
   */
  async generate(
    config: MusicGenerationConfig,
    providerType?: ProviderType,
  ): Promise<MusicGenerationResult & { provider: string; rawResponse?: any }> {
    const provider = await this.getProvider(providerType);

    this.logger.log(
      `Generating music with provider: ${provider.name}, prompt: ${config.prompt.slice(0, 50)}...`,
    );

    const startTime = Date.now();

    try {
      // 创建任务
      const jobId = await provider.createGenerationTask(config);

      // 基于 provider 预估时间设置超时，并保留 5 分钟下限
      const estimatedTimeoutMs = Math.max(
        5 * 60 * 1000,
        (provider.estimateTime(config) + 60) * 1000,
      );
      const result = await provider.waitForCompletion(jobId, estimatedTimeoutMs);

      const duration = Date.now() - startTime;
      this.logger.log(
        `Music generation completed: ${provider.name}, duration: ${duration}ms`,
      );

      return {
        ...result,
        provider: provider.name,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      this.logger.error(
        `Music generation failed: ${provider.name}, duration: ${duration}ms, error: ${error.message}`,
      );

      return {
        success: false,
        provider: provider.name,
        aiInputs: this.readAiInputs(error),
        error: error.message,
      };
    }
  }

  /**
   * 检查所有 Provider 可用性
   */
  async checkProvidersAvailability(): Promise<
    { name: string; available: boolean }[]
  > {
    const results = [];

    for (const [name, provider] of this.providers) {
      try {
        const available = await provider.isAvailable();
        results.push({ name, available });
      } catch (error) {
        results.push({ name, available: false });
      }
    }

    return results;
  }

  private readAiInputs(error: unknown): MusicGenerationAIInputs | undefined {
    if (
      error &&
      typeof error === 'object' &&
      'aiInputs' in error &&
      (error as { aiInputs?: MusicGenerationAIInputs }).aiInputs
    ) {
      return (error as { aiInputs: MusicGenerationAIInputs }).aiInputs;
    }

    return undefined;
  }
}
