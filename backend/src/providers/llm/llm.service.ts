import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LLMProvider, PromptOptimizationTarget } from './llm-provider.interface';
import { DeepSeekProvider } from './deepseek.provider';
import { OpenAILLMProvider } from './openai.provider';
import { ZhipuLLMProvider } from './zhipu.provider';
import { PromptBuilderService } from '../../modules/music/services/prompt-builder.service';
import { MusicGenerationConfig } from '../music-provider.interface';

export type LLMProviderType = 'deepseek' | 'openai' | 'zhipu' | 'auto';

@Injectable()
export class LLMService implements OnModuleInit {
  private readonly logger = new Logger(LLMService.name);
  private providers: Map<string, LLMProvider> = new Map();
  private defaultProvider: string | null = null;
  private llmEnabled = false;
  private readonly promptLengthLimits: Record<PromptOptimizationTarget, number> = {
    suno: 320,
    udio: 480,
    minimax: 700,
    acestep: 320,
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly promptBuilder: PromptBuilderService,
    private readonly deepseekProvider: DeepSeekProvider,
    private readonly openaiProvider: OpenAILLMProvider,
    private readonly zhipuProvider: ZhipuLLMProvider,
  ) {}

  onModuleInit() {
    // 注册所有提供者
    this.registerProvider(this.deepseekProvider);
    this.registerProvider(this.openaiProvider);
    this.registerProvider(this.zhipuProvider);

    // 确定默认提供者
    this.determineDefaultProvider();

    if (this.llmEnabled) {
      this.logger.log(`LLM optimization enabled, using provider: ${this.defaultProvider}`);
    } else {
      this.logger.log('LLM optimization disabled, using template-based prompt builder');
    }
  }

  private registerProvider(provider: LLMProvider) {
    this.providers.set(provider.name, provider);
  }

  private determineDefaultProvider() {
    const configProvider = this.configService.get<LLMProviderType>('LLM_PROVIDER', 'auto');

    if (configProvider === 'auto') {
      // 按优先级自动选择：Zhipu > DeepSeek > OpenAI
      const priority = ['zhipu', 'deepseek', 'openai'];
      for (const name of priority) {
        const provider = this.providers.get(name);
        if (provider?.isAvailable()) {
          this.defaultProvider = name;
          this.llmEnabled = true;
          break;
        }
      }
    } else {
      const provider = this.providers.get(configProvider);
      if (provider?.isAvailable()) {
        this.defaultProvider = configProvider;
        this.llmEnabled = true;
      } else {
        this.logger.warn(`Configured LLM provider '${configProvider}' is not available`);
      }
    }
  }

  /**
   * 检查 LLM 优化是否启用
   */
  isEnabled(): boolean {
    return this.llmEnabled;
  }

  /**
   * 获取当前使用的提供者名称
   */
  getCurrentProvider(): string | null {
    return this.defaultProvider;
  }

  /**
   * 获取所有可用的提供者
   */
  getAvailableProviders(): string[] {
    const available: string[] = [];
    for (const [name, provider] of this.providers) {
      if (provider.isAvailable()) {
        available.push(name);
      }
    }
    return available;
  }

  /**
   * 优化音乐 Prompt
   * 如果 LLM 未启用，则使用模板方式
   */
  async optimizePrompt(
    userInput: string,
    config: MusicGenerationConfig,
    targetProvider: PromptOptimizationTarget,
  ): Promise<string> {
    const fallbackPrompt = this.promptBuilder.buildProviderPrompt(config, targetProvider);

    // 如果没有可用的 LLM，使用模板方式
    if (!this.llmEnabled || !this.defaultProvider) {
      this.logger.debug('Using template-based prompt builder (no LLM available)');
      return fallbackPrompt;
    }

    const provider = this.providers.get(this.defaultProvider);
    if (!provider) {
      this.logger.warn('LLM provider not found, falling back to template');
      return fallbackPrompt;
    }

    try {
      this.logger.debug(
        `Optimizing ${targetProvider} prompt with ${this.defaultProvider}`,
      );
      const optimizedPrompt = await provider.optimizePrompt(
        userInput,
        config,
        targetProvider,
      );
      return this.validateOptimizedPrompt(
        optimizedPrompt,
        targetProvider,
        fallbackPrompt,
      );
    } catch (error: any) {
      this.logger.warn(
        `LLM optimization failed (${this.defaultProvider}): ${error.message}, falling back to builder template`,
      );
      return fallbackPrompt;
    }
  }

  /**
   * 生成歌词
   */
  async generateLyrics(theme: string, style: string, emotion: string): Promise<string | null> {
    if (!this.llmEnabled || !this.defaultProvider) {
      return null;
    }

    const provider = this.providers.get(this.defaultProvider);
    if (!provider || !provider.generateLyrics) {
      return null;
    }

    try {
      return await provider.generateLyrics(theme, style, emotion);
    } catch (error: any) {
      this.logger.error(`Lyrics generation failed: ${error.message}`);
      return null;
    }
  }

  /**
   * 为 MiniMax 自动生成歌词；如果 LLM 不可用或结果不合格，则回退到模板歌词
   */
  async generateMinimaxLyrics(config: MusicGenerationConfig): Promise<string> {
    const fallbackLyrics = this.promptBuilder.buildMinimaxAutoLyrics(config);

    if (!this.llmEnabled || !this.defaultProvider) {
      this.logger.debug('Using template-based MiniMax lyrics (no LLM available)');
      return fallbackLyrics;
    }

    const provider = this.providers.get(this.defaultProvider);
    if (!provider?.generateMinimaxLyrics) {
      this.logger.warn('LLM provider does not support MiniMax lyrics generation, falling back');
      return fallbackLyrics;
    }

    try {
      const lyrics = await provider.generateMinimaxLyrics(config);
      return this.validateGeneratedLyrics(lyrics, fallbackLyrics);
    } catch (error: any) {
      this.logger.warn(
        `MiniMax lyrics generation failed (${this.defaultProvider}): ${error.message}, falling back to template lyrics`,
      );
      return fallbackLyrics;
    }
  }

  /**
   * 获取 LLM 状态信息
   */
  getStatus(): {
    enabled: boolean;
    provider: string | null;
    availableProviders: string[];
  } {
    return {
      enabled: this.llmEnabled,
      provider: this.defaultProvider,
      availableProviders: this.getAvailableProviders(),
    };
  }

  private validateOptimizedPrompt(
    optimizedPrompt: string,
    targetProvider: PromptOptimizationTarget,
    fallbackPrompt: string,
  ): string {
    const invalidReason = this.getInvalidPromptReason(
      optimizedPrompt,
      targetProvider,
    );

    if (invalidReason) {
      this.logger.warn(
        `Optimized prompt rejected for ${targetProvider}: ${invalidReason}, falling back to builder template`,
      );
      return fallbackPrompt;
    }

    return optimizedPrompt.replace(/\s+/g, ' ').trim();
  }

  private getInvalidPromptReason(
    optimizedPrompt: string,
    targetProvider: PromptOptimizationTarget,
  ): string | null {
    const rawPrompt = optimizedPrompt?.trim();

    if (!rawPrompt) {
      return 'empty prompt';
    }

    if (rawPrompt.length < 12) {
      return 'prompt too short';
    }

    if (rawPrompt.length > this.promptLengthLimits[targetProvider]) {
      return `prompt too long (${rawPrompt.length})`;
    }

    if (!/[A-Za-z]/.test(rawPrompt)) {
      return 'prompt is not english-like';
    }

    if ((rawPrompt.match(/\n/g) || []).length > 3) {
      return 'prompt has too many lines';
    }

    if (/[\u4e00-\u9fff]/.test(rawPrompt)) {
      return 'prompt contains chinese characters';
    }

    const abnormalPatterns = [
      /```/,
      /https?:\/\//i,
      /<[^>]+>/,
      /^(sure|here(?:'|’)s|here is)\b/i,
      /^(optimized output|output|prompt|user description|description):/i,
      /^as an ai\b/i,
      /(用户描述|请优化以上描述|output an english prompt)/i,
    ];

    if (abnormalPatterns.some((pattern) => pattern.test(rawPrompt))) {
      return 'prompt contains meta or markup content';
    }

    return null;
  }

  private validateGeneratedLyrics(generatedLyrics: string, fallbackLyrics: string): string {
    const invalidReason = this.getInvalidLyricsReason(generatedLyrics);

    if (invalidReason) {
      this.logger.warn(
        `Generated MiniMax lyrics rejected: ${invalidReason}, falling back to template lyrics`,
      );
      return fallbackLyrics;
    }

    return generatedLyrics
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n');
  }

  private getInvalidLyricsReason(generatedLyrics: string): string | null {
    const rawLyrics = generatedLyrics?.trim();

    if (!rawLyrics) {
      return 'empty lyrics';
    }

    if (rawLyrics.length < 10) {
      return 'lyrics too short';
    }

    if (rawLyrics.length > 600) {
      return `lyrics too long (${rawLyrics.length})`;
    }

    const abnormalPatterns = [
      /```/,
      /https?:\/\//i,
      /<[^>]+>/,
      /^\s*(lyrics|output|response|title)\s*:/im,
      /^\s*(主歌|副歌|桥段|前奏|尾奏)\s*[:：]/im,
      /\b(female soprano|male tenor|humming|breathy|instrumental|no vocals)\b/i,
      /(以下是|这里是|这是你要的|sure,|here(?:'|’)s)/i,
    ];

    if (abnormalPatterns.some((pattern) => pattern.test(rawLyrics))) {
      return 'lyrics contain meta, structure tags, or vocal instructions';
    }

    const lines = rawLyrics
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line) => !/^\[(verse|chorus|bridge|intro|outro)\]$/i.test(line));

    if (lines.length < 2 || lines.length > 16) {
      return `unexpected number of lyric lines (${lines.length})`;
    }

    return null;
  }
}
