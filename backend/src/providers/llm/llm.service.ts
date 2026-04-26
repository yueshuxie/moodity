import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  LLMProvider,
  LLMTraceableMinimaxPackageResult,
  PromptOptimizationTarget,
} from './llm-provider.interface';
import { DeepSeekProvider } from './deepseek.provider';
import { OpenAILLMProvider } from './openai.provider';
import { ZhipuLLMProvider } from './zhipu.provider';
import { PromptBuilderService } from '../../modules/music/services/prompt-builder.service';
import {
  AITextModelInput,
  MinimaxLLMPackageOutput,
  MusicGenerationConfig,
} from '../music-provider.interface';
import { LLMTraceableTextResult } from './llm-provider.interface';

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
    const result = await this.optimizePromptWithTrace(
      userInput,
      config,
      targetProvider,
    );
    return result.output;
  }

  async optimizePromptWithTrace(
    userInput: string,
    config: MusicGenerationConfig,
    targetProvider: PromptOptimizationTarget,
  ): Promise<{ output: string; input: AITextModelInput | null }> {
    const fallbackPrompt = this.promptBuilder.buildProviderPrompt(config, targetProvider);

    // 如果没有可用的 LLM，使用模板方式
    if (!this.llmEnabled || !this.defaultProvider) {
      this.logger.debug('Using template-based prompt builder (no LLM available)');
      return {
        output: fallbackPrompt,
        input: null,
      };
    }

    const provider = this.providers.get(this.defaultProvider);
    if (!provider) {
      this.logger.warn('LLM provider not found, falling back to template');
      return {
        output: fallbackPrompt,
        input: null,
      };
    }

    try {
      this.logger.debug(
        `Optimizing ${targetProvider} prompt with ${this.defaultProvider}`,
      );
      const tracedResult = await this.optimizePromptWithProviderTrace(
        provider,
        userInput,
        config,
        targetProvider,
      );
      return {
        output: this.validateOptimizedPrompt(
          tracedResult.output,
          targetProvider,
          fallbackPrompt,
        ),
        input: tracedResult.input,
      };
    } catch (error: any) {
      this.logger.warn(
        `LLM optimization failed (${this.defaultProvider}): ${error.message}, falling back to builder template`,
      );
      return {
        output: fallbackPrompt,
        input: this.readTraceInput(error),
      };
    }
  }

  async generateMinimaxPackageWithTrace(
    config: MusicGenerationConfig,
  ): Promise<{ output: MinimaxLLMPackageOutput; input: AITextModelInput | null }> {
    const fallbackOutput: MinimaxLLMPackageOutput = {
      prompts: this.promptBuilder.buildProviderPrompt(config, 'minimax'),
      lyrics: this.promptBuilder.buildMinimaxAutoLyrics(config),
    };

    if (!this.llmEnabled || !this.defaultProvider) {
      this.logger.debug('Using template-based MiniMax prompt+lyrics package (no LLM available)');
      return {
        output: fallbackOutput,
        input: null,
      };
    }

    const provider = this.providers.get(this.defaultProvider);
    if (!provider?.generateMinimaxPackageWithTrace) {
      this.logger.warn('LLM provider does not support MiniMax prompt+lyrics package generation, falling back');
      return {
        output: fallbackOutput,
        input: null,
      };
    }

    try {
      const tracedResult = await this.generateMinimaxPackageWithProviderTrace(
        provider,
        config,
      );
      return {
        output: this.normalizeMinimaxPackage(
          tracedResult.output,
          fallbackOutput,
          config,
        ),
        input: tracedResult.input,
      };
    } catch (error: any) {
      this.logger.warn(
        `MiniMax package generation failed (${this.defaultProvider}): ${error.message}, falling back to template prompt+lyrics package`,
      );
      return {
        output: fallbackOutput,
        input: this.readTraceInput(error),
      };
    }
  }

  async generateSongTitle(
    config: MusicGenerationConfig,
    lyrics?: string,
  ): Promise<string> {
    const fallbackTitle = this.promptBuilder.buildSongTitle(config, lyrics);

    if (!this.llmEnabled || !this.defaultProvider) {
      this.logger.debug('Using template-based song title (no LLM available)');
      return fallbackTitle;
    }

    const provider = this.providers.get(this.defaultProvider);
    if (!provider?.generateSongTitle) {
      this.logger.warn('LLM provider does not support song title generation, falling back');
      return fallbackTitle;
    }

    try {
      const title = await provider.generateSongTitle(config, lyrics);
      return this.validateGeneratedSongTitle(title, fallbackTitle);
    } catch (error: any) {
      this.logger.warn(
        `Song title generation failed (${this.defaultProvider}): ${error.message}, falling back to template title`,
      );
      return fallbackTitle;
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

  isGenericSongTitle(title: string | null | undefined): boolean {
    const normalizedTitle = title?.trim();

    if (!normalizedTitle) {
      return true;
    }

    const genericPatterns = [
      /^(emotion music|test music|untitled|untitled track|demo)$/i,
      /^(happy|calm|lonely|energetic|missing|insomnia|healing|anxious|angry|confident|passionate|heartbroken|relieved|nostalgic|sweet|dark|broken)(?: song| melody| music)?$/i,
      /^(快乐|平静|孤独|兴奋|思念|失眠|治愈|焦虑|愤怒|自信|热血|伤心|释然|怀旧|甜蜜|暗黑|破碎感)(?:之歌|的旋律|旋律|时刻|之音)?$/,
      /^(mini\s*max|ace-step)(?: music)?$/i,
      /^track\s*\d+$/i,
      /^第?\d+首$/,
    ];

    return genericPatterns.some((pattern) => pattern.test(normalizedTitle));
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

  private normalizeMinimaxPackage(
    generatedPackage: MinimaxLLMPackageOutput,
    fallbackOutput: MinimaxLLMPackageOutput,
    config: MusicGenerationConfig,
  ): MinimaxLLMPackageOutput {
    return {
      prompts: this.normalizeGeneratedMinimaxPrompt(
        generatedPackage?.prompts || generatedPackage?.tags || '',
        fallbackOutput.prompts,
      ),
      lyrics: this.normalizeGeneratedLyrics(
        generatedPackage?.lyrics,
        fallbackOutput.lyrics,
        config,
      ),
    };
  }

  private normalizeGeneratedMinimaxPrompt(
    generatedPrompt: string,
    fallbackPrompt: string,
  ): string {
    const normalizedPrompt = (generatedPrompt || '')
      .replace(/^```(?:json|text)?\s*\n?/i, '')
      .replace(/\n?```\s*$/i, '')
      .replace(/\r\n/g, ' ')
      .replace(/\n+/g, ', ')
      .replace(/\s*,\s*/g, ', ')
      .replace(/\s+/g, ' ')
      .replace(/^,\s*|,\s*$/g, '')
      .trim();

    const fatalReason = this.getFatalMinimaxPromptReason(normalizedPrompt);

    if (fatalReason) {
      this.logger.warn(
        `Generated MiniMax prompt unusable: ${fatalReason}, falling back to builder prompt`,
      );
      return fallbackPrompt;
    }

    if (normalizedPrompt.length > 300) {
      this.logger.warn(
        `Generated MiniMax prompt too long (${normalizedPrompt.length}), truncating to 300 characters instead of falling back`,
      );
      return normalizedPrompt.slice(0, 300).trim();
    }

    return normalizedPrompt;
  }

  private validateGeneratedSongTitle(
    generatedTitle: string,
    fallbackTitle: string,
  ): string {
    const invalidReason = this.getInvalidSongTitleReason(generatedTitle);

    if (invalidReason) {
      this.logger.warn(
        `Generated song title rejected: ${invalidReason}, falling back to template title`,
      );
      return fallbackTitle;
    }

    return generatedTitle.trim();
  }

  private async optimizePromptWithProviderTrace(
    provider: LLMProvider,
    userInput: string,
    config: MusicGenerationConfig,
    targetProvider: PromptOptimizationTarget,
  ): Promise<LLMTraceableTextResult> {
    if (provider.optimizePromptWithTrace) {
      return provider.optimizePromptWithTrace(userInput, config, targetProvider);
    }

    const output = await provider.optimizePrompt(userInput, config, targetProvider);
    return {
      output,
      input: {
        provider: provider.name,
        systemPrompt: '',
        userPrompt: '',
      },
    };
  }

  private async generateMinimaxPackageWithProviderTrace(
    provider: LLMProvider,
    config: MusicGenerationConfig,
  ): Promise<LLMTraceableMinimaxPackageResult> {
    if (provider.generateMinimaxPackageWithTrace) {
      return provider.generateMinimaxPackageWithTrace(config);
    }

    throw new Error(`LLM provider ${provider.name} does not support MiniMax package generation`);
  }

  private readTraceInput(error: unknown): AITextModelInput | null {
    if (
      error &&
      typeof error === 'object' &&
      'llmInput' in error &&
      (error as { llmInput?: AITextModelInput }).llmInput
    ) {
      return (error as { llmInput: AITextModelInput }).llmInput;
    }

    return null;
  }

  private getFatalMinimaxPromptReason(generatedPrompt: string): string | null {
    const rawPrompt = generatedPrompt?.trim();

    if (!rawPrompt) {
      return 'empty prompt';
    }

    if (rawPrompt.length < 10) {
      return 'prompt too short';
    }

    const abnormalPatterns = [
      /https?:\/\//i,
      /<[^>]+>/,
      /^\s*(tags|prompt|output)\s*[:：]/i,
      /^\s*[{[]/,
      /\bjson\b/i,
    ];

    if (abnormalPatterns.some((pattern) => pattern.test(rawPrompt))) {
      return 'prompt contains meta or markup content';
    }

    return null;
  }

  private getInvalidSongTitleReason(generatedTitle: string): string | null {
    const rawTitle = generatedTitle?.trim();

    if (!rawTitle) {
      return 'empty title';
    }

    if (rawTitle.length < 2) {
      return 'title too short';
    }

    if (rawTitle.length > 32) {
      return `title too long (${rawTitle.length})`;
    }

    if (/\n/.test(rawTitle)) {
      return 'title has multiple lines';
    }

    if (this.isGenericSongTitle(rawTitle)) {
      return 'title is generic';
    }

    const abnormalPatterns = [
      /```/,
      /https?:\/\//i,
      /<[^>]+>/,
      /^\s*(title|song title|标题|歌名)\s*[:：]/i,
      /\b(song|melody|music title|prompt|chorus|verse)\b/i,
      /(这首歌|这一首歌|歌名|标题)/,
    ];

    if (abnormalPatterns.some((pattern) => pattern.test(rawTitle))) {
      return 'title contains meta wording';
    }

    const englishWordCount = rawTitle.split(/\s+/).filter(Boolean).length;
    if (!/[\u4e00-\u9fff]/.test(rawTitle) && englishWordCount > 6) {
      return `title has too many words (${englishWordCount})`;
    }

    if (/[\u4e00-\u9fff]/.test(rawTitle) && rawTitle.replace(/[^\u4e00-\u9fff]/g, '').length > 12) {
      return 'title has too many chinese characters';
    }

    return null;
  }

  private normalizeGeneratedLyrics(
    generatedLyrics: string,
    fallbackLyrics: string,
    _config: MusicGenerationConfig,
  ): string {
    const normalizedLyrics = (generatedLyrics || '')
      .replace(/^```(?:markdown|text|json)?\s*\n?/i, '')
      .replace(/\n?```\s*$/i, '')
      .replace(/^\s*(lyrics|output|response|title)\s*[:：]\s*/im, '')
      .replace(/\[副歌\]/gi, '[chorus]')
      .replace(/\[主歌\]/gi, '[verse]')
      .replace(/\[桥段\]/gi, '[bridge]')
      .replace(/\[前奏\]/gi, '[intro]')
      .replace(/\[尾奏\]/gi, '[outro]')
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n')
      .trim();

    const fatalReason = this.getFatalLyricsReason(normalizedLyrics);

    if (fatalReason) {
      this.logger.warn(
        `Generated MiniMax lyrics unusable: ${fatalReason}, falling back to template lyrics`,
      );
      return fallbackLyrics;
    }

    if (normalizedLyrics.length > 600) {
      this.logger.warn(
        `Generated MiniMax lyrics too long (${normalizedLyrics.length}), truncating to 600 characters instead of falling back`,
      );
      return normalizedLyrics.slice(0, 600).trim();
    }

    return normalizedLyrics;
  }

  private getFatalLyricsReason(generatedLyrics: string): string | null {
    const rawLyrics = generatedLyrics?.trim();

    if (!rawLyrics) {
      return 'empty lyrics';
    }

    if (rawLyrics.length < 10) {
      return 'lyrics too short';
    }

    const fatalPatterns = [
      /https?:\/\//i,
      /<[^>]+>/,
      /^\s*(\{|\[")/,
    ];

    if (fatalPatterns.some((pattern) => pattern.test(rawLyrics))) {
      return 'lyrics contain unusable markup or payload content';
    }

    return null;
  }

}
