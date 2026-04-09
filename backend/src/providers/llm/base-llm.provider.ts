import { Injectable, Logger } from '@nestjs/common';
import {
  LLMProvider,
  LLMResponse,
  PromptOptimizationTarget,
} from './llm-provider.interface';
import { MusicGenerationConfig } from '../music-provider.interface';

/**
 * LLM 基础提供者 - 实现通用的 HTTP 调用逻辑
 */
@Injectable()
export abstract class BaseLLMProvider implements LLMProvider {
  protected readonly logger = new Logger(this.constructor.name);

  abstract readonly name: string;
  abstract isAvailable(): boolean;

  /**
   * 调用 LLM API
   */
  protected abstract callLLM(systemPrompt: string, userPrompt: string): Promise<LLMResponse>;

  /**
   * 优化用户输入的音乐描述
   */
  async optimizePrompt(
    userInput: string,
    config: MusicGenerationConfig,
    targetProvider: PromptOptimizationTarget,
  ): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error(`${this.name} provider is not available`);
    }

    const systemPrompt = this.buildSystemPrompt(targetProvider);
    const userPrompt = this.buildUserPrompt(userInput, config, targetProvider);

    try {
      const response = await this.callLLM(systemPrompt, userPrompt);
      return this.parseOptimizedPrompt(response.content);
    } catch (error) {
      this.logger.error(`Failed to optimize prompt: ${error.message}`);
      throw error;
    }
  }

  /**
   * 构建系统提示词
   */
  protected buildSystemPrompt(targetProvider: PromptOptimizationTarget): string {
    const commonInstruction = `You are a professional music prompt engineer. Transform the user's idea into one high-quality English prompt for an AI music generator.

General rules:
- Output ONLY the final English prompt
- No explanations, no markdown, no labels, no bullet points
- Use concrete musical language: mood, style, instrumentation, arrangement, texture, atmosphere
- Keep the prompt natural and production-focused`;

    switch (targetProvider) {
      case 'suno':
        return `${commonInstruction}

Target model: Suno instrumental generation.
Specific rules:
- Keep the prompt concise and vivid
- Focus on genre, mood, instrumentation, sonic texture, and scene
- Do not include lyrics, verses, chorus, or singing instructions
- Avoid meta instructions and formatting
- Keep the final prompt under 320 characters when possible`;
      case 'udio':
        return `${commonInstruction}

Target model: Udio music generation.
Specific rules:
- Allow slightly richer atmosphere and arrangement details than Suno
- Emphasize style, mood, instrumentation, groove, and scene
- Keep it as one vivid prompt without labels or lists
- Keep the final prompt under 480 characters when possible`;
      case 'minimax':
        return `${commonInstruction}

Target model: MiniMax music generation.
Specific rules:
- Focus on emotion, arrangement, production details, and musical direction
- If a long target duration is requested, shape the prompt like a full-length song with development across multiple sections
- If lyrics are provided separately, do not repeat full lyrics in the prompt
- Keep the prompt clear, expressive, and production-oriented
- Keep the final prompt under 700 characters when possible`;
      case 'acestep':
        return `${commonInstruction}

Target model: ACE-Step music generation.
Specific rules:
- Output a concise comma-separated English tags string
- Focus on mood, genre, instrumentation, atmosphere, and scene
- Prefer instrumental guidance unless lyrics are clearly provided separately
- No sentences, no labels, no markdown, no lyrics
- Keep the final tags string under 320 characters when possible`;
    }
  }

  /**
   * 构建用户提示词
   */
  protected buildUserPrompt(
    userInput: string,
    config: MusicGenerationConfig,
    targetProvider: PromptOptimizationTarget,
  ): string {
    const parts: string[] = [];

    parts.push(`Target model: ${targetProvider}`);
    parts.push(`Original user input: ${userInput}`);

    if (config.emotionTag) {
      parts.push(`Emotion tag: ${config.emotionTag}`);
    }

    if (config.scenePreset) {
      parts.push(`Scene preset: ${config.scenePreset}`);
    }

    if (config.style) {
      parts.push(`Style: ${config.style}`);
    }

    if (config.instruments?.length) {
      parts.push(`Instruments: ${config.instruments.join(', ')}`);
    }

    if (config.tempo) {
      parts.push(`Tempo: ${config.tempo}`);
    }

    const requestedDuration = this.getRequestedDurationSeconds(config);
    if (requestedDuration) {
      parts.push(`Target duration: about ${requestedDuration} seconds (${this.formatDurationLabel(requestedDuration)})`);
    }

    if (config.bpm) {
      parts.push(`BPM: ${config.bpm}`);
    }

    if (config.key) {
      parts.push(`Key: ${config.key}`);
    }

    if (config.mode) {
      parts.push(`Mode: ${config.mode}`);
    }

    if (config.energy !== undefined) {
      parts.push(`Energy level: ${config.energy}`);
    }

    if (config.complexity !== undefined) {
      parts.push(`Arrangement complexity: ${config.complexity}`);
    }

    if (config.moodWeight !== undefined) {
      parts.push(`Emotional focus weight: ${config.moodWeight}`);
    }

    if (config.weather) {
      parts.push(`Weather: ${config.weather}`);
    }

    if (config.timeOfDay) {
      parts.push(`Time of day: ${config.timeOfDay}`);
    }

    if (config.activity) {
      parts.push(`Current activity: ${config.activity}`);
    }

    if (config.location) {
      parts.push(`Location: ${config.location}`);
    }

    if (targetProvider === 'suno') {
      parts.push('Special constraint: downstream generation uses instrumental mode, so avoid lyrics or vocal instructions.');
    }

    if (targetProvider === 'udio') {
      parts.push('Special constraint: prioritize vibe, production texture, and arrangement over long narrative text.');
    }

    if (targetProvider === 'minimax') {
      parts.push('Special constraint: focus on arrangement and emotional direction.');
      if (requestedDuration && requestedDuration >= 150) {
        parts.push('Special constraint: make it feel like a full-length song rather than a short clip.');
      }

      if (config.lyrics?.trim()) {
        parts.push('Lyrics are sent separately to the downstream model. Do not repeat full lyrics in the prompt.');
      }
    }

    if (targetProvider === 'acestep') {
      parts.push('Special constraint: downstream generation uses the tags field, so return a concise comma-separated English tags string.');

      if (!config.lyrics?.trim()) {
        parts.push('Special constraint: no lyrics are provided downstream, so bias toward instrumental and no vocals.');
      }
    }

    parts.push('Return only the final English prompt.');

    return parts.join('\n');
  }

  /**
   * 解析优化后的Prompt
   */
  protected parseOptimizedPrompt(content: string): string {
    // 移除可能的 markdown 格式
    let prompt = content.trim();

    // 移除 ```markdown 或 ``` 包裹
    prompt = prompt.replace(/^```(?:markdown|text)?\s*\n?/i, '');
    prompt = prompt.replace(/\n?```\s*$/i, '');

    // 移除 "优化输出:" 或 "Optimized:" 等前缀
    prompt = prompt.replace(/^(优化输出|Optimized Output|Output):\s*/i, '');

    return prompt.trim();
  }

  /**
   * 生成歌词
   */
  async generateLyrics(theme: string, style: string, emotion: string): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error(`${this.name} provider is not available`);
    }

    const systemPrompt = `你是一位专业的词曲作家。请根据给定的主题、风格和情绪创作歌词。

## 要求
1. 歌词应该押韵、有节奏感
2. 包含主歌(Verse)和副歌(Chorus)结构
3. 语言优美、有意境
4. 长度适中，适合一首3-4分钟的歌曲`;

    const userPrompt = `主题: ${theme}\n风格: ${style}\n情绪: ${emotion}\n\n请创作歌词:`;

    const response = await this.callLLM(systemPrompt, userPrompt);
    return response.content.trim();
  }

  async generateMinimaxLyrics(config: MusicGenerationConfig): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error(`${this.name} provider is not available`);
    }

    const systemPrompt = this.buildMinimaxLyricsSystemPrompt();
    const userPrompt = this.buildMinimaxLyricsUserPrompt(config);
    const response = await this.callLLM(systemPrompt, userPrompt);
    return response.content.trim();
  }

  protected buildMinimaxLyricsSystemPrompt(): string {
    return `You write modern, singable lyrics for an emotion-first AI music app.

Rules:
- Output ONLY the final lyrics
- No markdown, no quotes, no explanations
- Use natural, modern song lyrics, not classical poetry, not archaic phrasing, not dense poetic imagery on every line
- Prefer a clear hook, simple emotional language, and light repetition that feels singable
- For about 30-60 seconds, write 4-6 short lines
- For about 90-150 seconds, write 8-10 short lines and you may use supported section tags like [verse] and [chorus]
- For about 180-240 seconds, write 10-14 short lines and use a clear verse/chorus structure with a repeated hook
- Make the lyrics emotionally vivid, memorable, and easy to sing
- Blend the user's emotional state with contextual cues such as weather, time of day, activity, and location when provided
- Keep the lyrics concise but sufficient for the target duration: total length between 40 and 600 characters for Chinese, or 20 and 140 words for English
- Do not include production notes or vocal instructions like "female soprano", "humming", or "breathy"`;
  }

  protected buildMinimaxLyricsUserPrompt(config: MusicGenerationConfig): string {
    const parts: string[] = [];
    const lyricLanguage = this.detectLyricLanguage(config);

    parts.push(`Preferred lyric language: ${lyricLanguage}`);
    parts.push(`Original user input: ${config.prompt}`);

    if (config.emotionTag) {
      parts.push(`Emotion tag: ${config.emotionTag}`);
    }

    if (config.scenePreset) {
      parts.push(`Scene preset: ${config.scenePreset}`);
    }

    if (config.style) {
      parts.push(`Style: ${config.style}`);
    }

    if (config.instruments?.length) {
      parts.push(`Instruments: ${config.instruments.join(', ')}`);
    }

    if (config.tempo) {
      parts.push(`Tempo: ${config.tempo}`);
    }

    const requestedDuration = this.getRequestedDurationSeconds(config);
    if (requestedDuration) {
      parts.push(`Target song duration: about ${requestedDuration} seconds (${this.formatDurationLabel(requestedDuration)})`);
    }

    if (config.bpm) {
      parts.push(`BPM: ${config.bpm}`);
    }

    if (config.key) {
      parts.push(`Key: ${config.key}`);
    }

    if (config.mode) {
      parts.push(`Mode: ${config.mode}`);
    }

    if (config.weather) {
      parts.push(`Weather: ${config.weather}`);
    }

    if (config.timeOfDay) {
      parts.push(`Time of day: ${config.timeOfDay}`);
    }

    if (config.activity) {
      parts.push(`Current activity: ${config.activity}`);
    }

    if (config.location) {
      parts.push(`Location: ${config.location}`);
    }

    if (config.energy !== undefined) {
      parts.push(`Energy level: ${config.energy}`);
    }

    if (config.complexity !== undefined) {
      parts.push(`Arrangement complexity: ${config.complexity}`);
    }

    if (config.moodWeight !== undefined) {
      parts.push(`Emotional focus weight: ${config.moodWeight}`);
    }

    parts.push(
      'Write lyrics that feel emotionally specific to the moment. Make them memorable, modern, and suitable for singing. Use clear hooks instead of overly literary lines.',
    );

    return parts.join('\n');
  }

  protected detectLyricLanguage(config: MusicGenerationConfig): 'zh' | 'en' {
    if (config.lyricLanguage === 'zh' || config.lyricLanguage === 'en') {
      return config.lyricLanguage;
    }

    const sample = [
      config.prompt,
      config.weather,
      config.timeOfDay,
      config.activity,
      config.location,
    ]
      .filter(Boolean)
      .join(' ');

    return /[\u4e00-\u9fff]/.test(sample) ? 'zh' : 'en';
  }

  protected getRequestedDurationSeconds(config: MusicGenerationConfig): number | undefined {
    if (config.duration && Number.isFinite(config.duration)) {
      return Math.max(30, Math.min(240, Math.round(config.duration)));
    }

    const prompt = config.prompt?.toLowerCase().trim();
    if (!prompt) {
      return undefined;
    }

    const minuteMatch = prompt.match(/(\d+(?:\.\d+)?)\s*(分钟|分|minutes?|mins?)/i);
    if (minuteMatch) {
      const minutes = Number(minuteMatch[1]);
      if (Number.isFinite(minutes) && minutes > 0) {
        return Math.max(30, Math.min(240, Math.round(minutes * 60)));
      }
    }

    const secondMatch = prompt.match(/(\d+(?:\.\d+)?)\s*(秒|seconds?|secs?)/i);
    if (secondMatch) {
      const seconds = Number(secondMatch[1]);
      if (Number.isFinite(seconds) && seconds > 0) {
        return Math.max(30, Math.min(240, Math.round(seconds)));
      }
    }

    return undefined;
  }

  protected formatDurationLabel(durationSeconds: number): string {
    const minutes = durationSeconds / 60;
    return Number.isInteger(minutes)
      ? `${minutes} minute${minutes === 1 ? '' : 's'}`
      : `${minutes.toFixed(1)} minutes`;
  }
}
