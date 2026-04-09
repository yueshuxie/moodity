import { MusicGenerationConfig } from '../music-provider.interface';

export type PromptOptimizationTarget = 'suno' | 'udio' | 'minimax' | 'acestep';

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

  /**
   * 生成歌词（可选功能）
   * @param theme 主题
   * @param style 风格
   * @param emotion 情绪
   * @returns 生成的歌词
   */
  generateLyrics?(theme: string, style: string, emotion: string): Promise<string>;

  /**
   * 为 MiniMax 自动生成适合演唱的歌词（可选功能）
   */
  generateMinimaxLyrics?(config: MusicGenerationConfig): Promise<string>;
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
