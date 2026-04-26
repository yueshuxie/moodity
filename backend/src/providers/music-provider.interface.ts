/**
 * AI 音乐生成配置
 */
export interface MusicGenerationConfig {
  prompt: string;
  emotionTag?: string;
  scenePreset?: string;
  style?: string;
  instruments?: string[];
  vocalStyle?: string;
  tempo?: 'slow' | 'medium' | 'fast';
  duration?: number; // 秒
  bpm?: number;
  key?: string;
  mode?: 'major' | 'minor';
  energy?: number;
  complexity?: number;
  moodWeight?: number;
  lyrics?: string;
  weather?: string;
  timeOfDay?: string;
  activity?: string;
  location?: string;
  lyricLanguage?: 'zh' | 'en';
  seed?: number;
  numberOfSteps?: number;
  scheduler?: 'euler' | 'heun';
  guidanceType?: 'apg' | 'cfg' | 'cfg_star';
  granularityScale?: number;
  guidanceInterval?: number;
  guidanceIntervalDecay?: number;
  guidanceScale?: number;
  minGuidanceScale?: number;
  tagGuidanceScale?: number;
  lyricGuidanceScale?: number;
  extendFromAudioId?: string;
  songFile?: string;
  voiceFile?: string;
  instrumentalFile?: string;
  voiceId?: string;
  instrumentalId?: string;
  sampleRate?: number;
  bitrate?: number;
  audioFormat?: 'mp3' | 'wav';
}

export interface AITextModelInput {
  provider: string;
  systemPrompt: string;
  userPrompt: string;
}

export interface MinimaxLLMPackageOutput {
  prompts: string;
  tags?: string;
  lyrics: string;
}

export interface MusicGenerationAIInputs {
  llmPackageInput?: AITextModelInput | null;
  llmPackageOutput?: MinimaxLLMPackageOutput | null;
  // legacy fields kept for backwards-compatible admin rendering of historical jobs
  promptOptimizationLlmInput?: AITextModelInput | null;
  lyricsGenerationLlmInput?: AITextModelInput | null;
  minimaxFinalInput?: {
    prompt: string;
    lyrics: string;
  } | null;
}

/**
 * AI 音乐生成结果
 */
export interface MusicGenerationResult {
  success: boolean;
  provider: string;
  generationPrompt?: string;
  audioBuffer?: Buffer;
  format?: string; // mp3, wav, etc.
  mimeType?: string;
  duration?: number; // 秒
  title?: string;
  description?: string;
  lyrics?: string;
  tags?: string[];
  cost?: number;
  rawResponse?: any;
  aiInputs?: MusicGenerationAIInputs;
  error?: string;
}

/**
 * 音乐生成状态
 */
export interface GenerationStatus {
  jobId: string;
  provider: string;
  status: 'pending' | 'generating' | 'succeeded' | 'failed';
  progress?: number; // 0-100
  result?: MusicGenerationResult;
  error?: string;
}

/**
 * 音乐生成 Provider 接口
 */
export interface IMusicProvider {
  /**
   * Provider 名称
   */
  readonly name: string;

  /**
   * 创建音乐生成任务
   */
  createGenerationTask(config: MusicGenerationConfig): Promise<string>;

  /**
   * 查询生成任务状态
   */
  getGenerationStatus(jobId: string): Promise<GenerationStatus>;

  /**
   * 等待生成完成并获取结果
   */
  waitForCompletion(
    jobId: string,
    timeout?: number,
  ): Promise<MusicGenerationResult>;

  /**
   * 取消生成任务
   */
  cancelGeneration(jobId: string): Promise<boolean>;

  /**
   * 估算生成成本
   */
  estimateCost(config: MusicGenerationConfig): number;

  /**
   * 估算生成时间（秒）
   */
  estimateTime(config: MusicGenerationConfig): number;

  /**
   * 检查 Provider 是否可用
   */
  isAvailable(): Promise<boolean>;
}
