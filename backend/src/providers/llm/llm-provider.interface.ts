import {
  AITextModelInput,
  MinimaxLLMPackageOutput,
  MusicGenerationConfig,
} from '../music-provider.interface';

export type PromptOptimizationTarget = 'suno' | 'udio' | 'acestep';

/**
 * LLM 提供者接口
 */
export interface LLMProvider {
  readonly name: string;

  /**
   * 检查提供者是否可用（API Key 是否配置）
   */
  isAvailable(): boolean;

  /**
   * 优化用户输入的音乐描述
   * @param userInput 用户原始输入
   * @param config 音乐生成配置
   * @param targetProvider 目标音乐模型
   * @returns 优化后的提示词
   */
  optimizePrompt(
    userInput: string,
    config: MusicGenerationConfig,
    targetProvider: PromptOptimizationTarget,
  ): Promise<string>;

  optimizePromptWithTrace?(
    userInput: string,
    config: MusicGenerationConfig,
    targetProvider: PromptOptimizationTarget,
  ): Promise<LLMTraceableTextResult>;

  generateMinimaxPackageWithTrace?(
    config: MusicGenerationConfig,
  ): Promise<LLMTraceableMinimaxPackageResult>;

  /**
   * 根据最终提示词/歌词生成更自然的歌曲标题（可选功能）
   */
  generateSongTitle?(config: MusicGenerationConfig, lyrics?: string): Promise<string>;
}

/**
 * LLM 配置选项
 */
export interface LLMConfig {
  provider: 'deepseek' | 'openai' | 'zhipu' | 'auto';
  deepseekApiKey?: string;
  deepseekBaseUrl?: string;
  openaiApiKey?: string;
  openaiBaseUrl?: string;
  zhipuApiKey?: string;
  zhipuBaseUrl?: string;
}

/**
 * LLM 响应格式
 */
export interface LLMResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface LLMTraceableTextResult {
  output: string;
  input: AITextModelInput;
}

export interface LLMTraceableMinimaxPackageResult {
  output: MinimaxLLMPackageOutput;
  input: AITextModelInput;
}

/**
 * 音乐 Prompt 优化请求
 */
export interface PromptOptimizeRequest {
  userInput: string;
  emotion?: string;
  scene?: string;
  style?: string;
  instruments?: string[];
  tempo?: string;
  duration?: number;
  language?: 'zh' | 'en';
}

/**
 * 优化后的音乐 Prompt
 */
export interface OptimizedPrompt {
  originalInput: string;
  optimizedPrompt: string;
  tags: string[];
  suggestedStyle: string;
  suggestedInstruments: string[];
  suggestedMood: string;
  lyrics?: string;
}
