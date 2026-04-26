import { Injectable, Logger } from '@nestjs/common';
import {
  LLMProvider,
  LLMTraceableMinimaxPackageResult,
  LLMResponse,
  LLMTraceableTextResult,
  PromptOptimizationTarget,
} from './llm-provider.interface';
import {
  AITextModelInput,
  MinimaxLLMPackageOutput,
  MusicGenerationConfig,
} from '../music-provider.interface';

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
  ): Promise<LLMTraceableTextResult> {
    if (!this.isAvailable()) {
      throw new Error(`${this.name} provider is not available`);
    }

    const systemPrompt = this.buildSystemPrompt(targetProvider);
    const userPrompt = this.buildUserPrompt(userInput, config, targetProvider);
    const input = this.buildTraceInput(systemPrompt, userPrompt);

    try {
      const response = await this.callLLM(systemPrompt, userPrompt);
      return {
        output: this.parseOptimizedPrompt(response.content),
        input,
      };
    } catch (error) {
      this.attachTraceInput(error, input);
      this.logger.error(`Failed to optimize prompt: ${error.message}`);
      throw error;
    }
  }

  /**
   * 构建系统提示词
   */
  protected buildSystemPrompt(targetProvider: PromptOptimizationTarget): string {
    const output = targetProvider === 'acestep'
      ? 'a concise comma-separated list of English music tags'
      : 'one concise English music prompt';

    return `You are a professional music prompt engineer.
Based on the user's description, generate ${output} for an AI music generator.
Include useful musical cues: genre, mood, tempo/BPM, instruments, groove, texture, atmosphere, and arrangement.`;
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

    parts.push(`Description: ${userInput}`);

    if (config.emotionTag) {
      parts.push(`Mood: ${config.emotionTag}`);
    }

    if (config.scenePreset) {
      parts.push(`Scene: ${config.scenePreset}`);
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
      parts.push(`Duration: about ${requestedDuration} seconds`);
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
      parts.push(`Energy: ${config.energy}`);
    }

    if (config.complexity !== undefined) {
      parts.push(`Arrangement complexity: ${config.complexity}`);
    }

    if (config.moodWeight !== undefined) {
      parts.push(`Emotional focus: ${config.moodWeight}`);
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

  async generateMinimaxPackageWithTrace(
    config: MusicGenerationConfig,
  ): Promise<LLMTraceableMinimaxPackageResult> {
    if (!this.isAvailable()) {
      throw new Error(`${this.name} provider is not available`);
    }

    const systemPrompt = this.buildMinimaxPackageSystemPrompt();
    const userPrompt = this.buildMinimaxPackageUserPrompt(config);
    const input = this.buildTraceInput(systemPrompt, userPrompt);

    try {
      const response = await this.callLLM(systemPrompt, userPrompt);
      return {
        output: this.parseMinimaxPackage(response.content),
        input,
      };
    } catch (error) {
      this.attachTraceInput(error, input);
      this.logger.error(`Failed to generate MiniMax package: ${error.message}`);
      throw error;
    }
  }

  async generateSongTitle(
    config: MusicGenerationConfig,
    lyrics?: string,
  ): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error(`${this.name} provider is not available`);
    }

    const systemPrompt = this.buildSongTitleSystemPrompt();
    const userPrompt = this.buildSongTitleUserPrompt(config, lyrics);
    const response = await this.callLLM(systemPrompt, userPrompt);
    return this.parseGeneratedSongTitle(response.content);
  }

  protected buildSongTitleSystemPrompt(): string {
    return `You are a music title editor for an emotion-first AI music app.

Task:
Create one finished song title from the user's description and lyrics.

Common title guidance:
- Use the same language as the lyrics or user input.
- Prefer concrete imagery, the emotional hook, or a memorable phrase from the lyrics.
- Chinese titles are usually 2-8 characters and no more than 12 characters.
- English titles are usually 2-5 words and no more than 32 characters.

Response format:
One song title.`;
  }

  protected buildSongTitleUserPrompt(
    config: MusicGenerationConfig,
    lyrics?: string,
  ): string {
    const parts: string[] = [];
    const language = lyrics && /[\u4e00-\u9fff]/.test(lyrics)
      ? 'zh'
      : this.detectLyricLanguage(config);

    parts.push(`Preferred title language: ${language}`);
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

    if (lyrics?.trim()) {
      parts.push(`Lyrics:\n${lyrics.trim()}`);
    }

    parts.push(
      'Create one title that sounds like a finished song release. Prefer a concrete image, lived moment, or hook phrase over abstract emotion labels.',
    );

    return parts.join('\n');
  }

  protected parseGeneratedSongTitle(content: string): string {
    let title = content.trim();

    title = title.replace(/^```(?:markdown|text)?\s*\n?/i, '');
    title = title.replace(/\n?```\s*$/i, '');
    title = title.replace(/^(标题|歌名|title)\s*[:：]\s*/i, '');
    title = title.split('\n')[0]?.trim() || '';
    title = title.replace(/^[\s"'“”‘’《》「」]+|[\s"'“”‘’《》「」。！？!?.,:;]+$/g, '');

    return title.trim();
  }

  protected buildMinimaxPackageSystemPrompt(): string {
    return `You are a Grammy-winning lyricist and music producer.

Based on the user's description and creative context, generate two fields for an AI music generator:
1. "prompts": the final English music description for the music model's prompt field, written as concise comma-separated sound descriptors: genre/subgenre, emotional tone, tempo/BPM, groove, instruments, vocal texture, production style, arrangement density, and sonic atmosphere.
2. "lyrics": professional song lyrics using supported section tags when useful: [intro], [verse], [chorus], [bridge], [outro].

Constraints:
- "prompts" must be 10-300 characters.
- "lyrics" must be 10-600 characters.
- Respond as a raw JSON object with exactly two keys: "prompts" and "lyrics".`;
  }

  protected buildMinimaxPackageUserPrompt(config: MusicGenerationConfig): string {
    const parts: string[] = [];
    const lyricLanguage = this.detectLyricLanguage(config) === 'zh' ? 'Chinese' : 'English';

    parts.push(`User description:\n${config.prompt}`);
    parts.push('');
    parts.push(`Lyric language:\n${lyricLanguage}`);

    const emotionalDirection = this.joinBriefPhrases([
      this.mapEmotionToCreativePhrase(config.emotionTag),
      this.mapSceneToCreativePhrase(config.scenePreset),
    ]);
    if (emotionalDirection) {
      parts.push('');
      parts.push(`Emotional context:\n${emotionalDirection}`);
    }

    const sceneAtmosphere = this.joinBriefPhrases([
      this.mapWeatherToCreativePhrase(config.weather),
      this.mapTimeOfDayToCreativePhrase(config.timeOfDay),
      this.mapActivityToCreativePhrase(config.activity),
      this.mapLocationToCreativePhrase(config.location),
    ]);
    if (sceneAtmosphere) {
      parts.push('');
      parts.push(`Scene context:\n${sceneAtmosphere}`);
    }

    const musicDirection = this.joinBriefPhrases([
      this.mapTempoToCreativePhrase(config.tempo),
      this.mapStyleToCreativePhrase(config.style),
      this.mapInstrumentsToCreativePhrase(config.instruments),
      this.mapVocalStyleToCreativePhrase(config.vocalStyle),
      this.mapBpmToCreativePhrase(config.bpm),
      this.mapKeyModeToCreativePhrase(config.key, config.mode),
      this.mapEnergyToCreativePhrase(config.energy),
      this.mapComplexityToCreativePhrase(config.complexity),
    ]);
    if (musicDirection) {
      parts.push('');
      parts.push(`Music context:\n${musicDirection}`);
    }

    return parts.join('\n');
  }

  private joinBriefPhrases(values: Array<string | null | undefined>): string {
    return values
      .map((value) => value?.trim())
      .filter((value): value is string => Boolean(value))
      .join(', ');
  }

  private mapEmotionToCreativePhrase(value?: string): string | null {
    const map: Record<string, string> = {
      happy: 'bright and joyful',
      calm: 'calm and steady',
      sad: 'sad and fragile',
      energetic: 'energetic and uplifting',
      romantic: 'tender and longing',
      melancholy: 'restless and melancholic',
      hopeful: 'warm and healing',
      anxious: 'tense but vulnerable',
      angry: 'angry and explosive',
      confident: 'confident and bold',
      passionate: 'passionate and high-spirited',
      heartbroken: 'heartbroken and raw',
      relieved: 'relieved and open',
      nostalgic: 'nostalgic and bittersweet',
      sweet: 'sweet and affectionate',
      dark: 'dark and intense',
      broken: 'fragile and shattered',
    };
    return value ? map[value] || this.humanizeCode(value) : null;
  }

  private mapSceneToCreativePhrase(value?: string): string | null {
    const map: Record<string, string> = {
      self_listening: 'for personal listening',
      social_post: 'for a social media mood post with a memorable hook',
      send_to_someone: 'direct and personal, made for one specific person',
      short_video: 'for short-video background music with an immediate hook',
      live_voiceover: 'for livestream or voice-over background music, unobtrusive and loop-friendly',
      cafe_restaurant: 'for cafe or restaurant background music, warm and comfortable',
      store_bgm: 'for retail background music, clean and repeatable',
      fitness_running: 'for fitness or running, steady and driving',
      bar_dj: 'for party, DJ, or live venue playback with strong low end',
      brand_event: 'for brand or event promo, polished and cinematic',
      street_square: 'for street or public square expression, direct and collective',
    };
    return value ? map[value] || this.humanizeCode(value) : null;
  }

  private mapWeatherToCreativePhrase(value?: string): string | null {
    const map: Record<string, string> = {
      sunny: 'sunny and bright',
      rainy: 'rainy and muted',
      cloudy: 'cloudy and soft',
      snowy: 'cold and quiet',
    };
    return value ? map[value] || this.humanizeCode(value) : null;
  }

  private mapTimeOfDayToCreativePhrase(value?: string): string | null {
    const map: Record<string, string> = {
      morning: 'morning light',
      afternoon: 'afternoon mood',
      evening: 'evening atmosphere',
      night: 'night atmosphere',
      late_night: 'late-night stillness',
    };
    return value ? map[value] || this.humanizeCode(value) : null;
  }

  private mapActivityToCreativePhrase(value?: string): string | null {
    const map: Record<string, string> = {
      being_alone: 'alone with thoughts',
      trying_to_sleep: 'trying to fall asleep',
      watching_rain: 'watching the rain',
      starting_day: 'starting the day',
      commuting: 'moving through the city',
      working: 'working at a desk',
      hanging_out: 'hanging out with friends',
      drinking_coffee: 'drinking coffee',
      resting: 'resting at home',
      workout: 'working out',
      square_dance: 'joining a square dance',
    };
    return value ? map[value] || this.humanizeCode(value) : null;
  }

  private mapLocationToCreativePhrase(value?: string): string | null {
    const map: Record<string, string> = {
      room: 'in a private room',
      bedroom: 'in a bedroom',
      home: 'at home',
      desk: 'at a desk',
      subway: 'on the subway',
      cafe_restaurant: 'inside a cafe or restaurant',
      window_side: 'beside a window',
      downtown: 'downtown',
      gym: 'in a gym',
      public_square: 'in a public square',
    };
    return value ? map[value] || null : null;
  }

  private mapTempoToCreativePhrase(value?: string): string | null {
    const map: Record<string, string> = {
      slow: 'slow tempo',
      medium: 'medium tempo',
      fast: 'fast tempo',
    };
    return value ? map[value] || this.humanizeCode(value) : null;
  }

  private mapStyleToCreativePhrase(value?: string): string | null {
    return value ? `${this.humanizeCode(value)} style` : null;
  }

  private mapInstrumentsToCreativePhrase(values?: string[]): string | null {
    if (!values?.length) {
      return null;
    }
    return `featuring ${values.map((value) => this.humanizeCode(value)).join(' and ')}`;
  }

  private mapVocalStyleToCreativePhrase(value?: string): string | null {
    const map: Record<string, string> = {
      male: 'male lead vocal',
      female: 'female lead vocal',
      rap: 'rap vocal delivery',
      choir: 'choir vocals',
      deep: 'deep vocal tone',
      child: 'childlike vocal tone',
      instrumental: 'instrumental with no vocals',
    };
    return value ? map[value] || this.humanizeCode(value) : null;
  }

  private mapBpmToCreativePhrase(value?: number): string | null {
    return value ? `around ${value} BPM` : null;
  }

  private mapKeyModeToCreativePhrase(key?: string, mode?: string): string | null {
    if (key && mode) {
      return `${key} ${mode} mood`;
    }
    if (mode) {
      return `${mode} mood`;
    }
    return null;
  }

  private mapEnergyToCreativePhrase(value?: number): string | null {
    if (value === undefined) {
      return null;
    }
    if (value < 0.35) {
      return 'low energy';
    }
    if (value > 0.75) {
      return 'high energy';
    }
    return 'moderate energy';
  }

  private mapComplexityToCreativePhrase(value?: number): string | null {
    if (value === undefined) {
      return null;
    }
    if (value <= 2) {
      return 'simple arrangement';
    }
    if (value >= 4) {
      return 'layered arrangement';
    }
    return 'balanced arrangement';
  }

  private humanizeCode(value: string): string {
    return value.replace(/[_-]+/g, ' ').trim();
  }

  protected parseMinimaxPackage(content: string): MinimaxLLMPackageOutput {
    let normalized = content.trim();

    normalized = normalized.replace(/^```(?:json|javascript|text)?\s*\n?/i, '');
    normalized = normalized.replace(/\n?```\s*$/i, '');

    const firstBraceIndex = normalized.indexOf('{');
    const lastBraceIndex = normalized.lastIndexOf('}');
    if (firstBraceIndex !== -1 && lastBraceIndex > firstBraceIndex) {
      normalized = normalized.slice(firstBraceIndex, lastBraceIndex + 1);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(normalized);
    } catch (error) {
      try {
        parsed = JSON.parse(this.escapeJsonControlCharactersInStrings(normalized));
      } catch {
        const looseParsed = this.parseLooseMinimaxPackage(normalized);
        if (looseParsed) {
          return looseParsed;
        }

        throw new Error(
          `Invalid MiniMax package JSON: ${error instanceof Error ? error.message : 'parse failed'}`,
        );
      }
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('MiniMax package response is not a JSON object');
    }

    const prompts = typeof (parsed as { prompts?: unknown }).prompts === 'string'
        ? (parsed as { prompts: string }).prompts.trim()
      : typeof (parsed as { tags?: unknown }).tags === 'string'
        ? (parsed as { tags: string }).tags.trim()
      : typeof (parsed as { prompt?: unknown }).prompt === 'string'
        ? (parsed as { prompt: string }).prompt.trim()
      : '';
    const rawLyrics = (parsed as { lyrics?: unknown }).lyrics;
    const lyrics = this.normalizeMinimaxLyrics(rawLyrics);

    if (!prompts || !lyrics) {
      const looseParsed = this.parseLooseMinimaxPackage(normalized);
      if (looseParsed) {
        return looseParsed;
      }

      throw new Error('MiniMax package JSON must contain non-empty string fields "prompts" and "lyrics"');
    }

    return {
      prompts,
      lyrics,
    };
  }

  private normalizeMinimaxLyrics(value: unknown): string {
    if (typeof value === 'string') {
      return value.trim();
    }

    if (Array.isArray(value)) {
      return value
        .map((item) => this.normalizeMinimaxLyrics(item))
        .filter(Boolean)
        .join('\n')
        .trim();
    }

    if (value && typeof value === 'object') {
      const entries = Object.entries(value as Record<string, unknown>);
      const orderedKeys = ['intro', 'verse', 'chorus', 'bridge', 'outro'];
      const orderedEntries = [
        ...orderedKeys
          .map((section) => entries.find(([key]) => this.normalizeLyricSectionName(key) === section))
          .filter((entry): entry is [string, unknown] => Boolean(entry)),
        ...entries.filter(([key]) => !orderedKeys.includes(this.normalizeLyricSectionName(key) || '')),
      ];

      return orderedEntries
        .map(([key, item]) => {
          const text = this.normalizeMinimaxLyrics(item);
          if (!text) {
            return '';
          }

          const section = this.normalizeLyricSectionName(key);
          if (!section || /^\s*\[(?:intro|verse|chorus|bridge|outro)\]/i.test(text)) {
            return text;
          }

          return `[${section}]\n${text}`;
        })
        .filter(Boolean)
        .join('\n')
        .trim();
    }

    return '';
  }

  private normalizeLyricSectionName(key: string): string | null {
    const normalized = key.toLowerCase().replace(/[\[\]\s_-]/g, '');
    if (['intro', 'verse', 'chorus', 'bridge', 'outro'].includes(normalized)) {
      return normalized;
    }
    return null;
  }

  private escapeJsonControlCharactersInStrings(content: string): string {
    let output = '';
    let inString = false;
    let escaped = false;

    for (const char of content) {
      if (escaped) {
        output += char;
        escaped = false;
        continue;
      }

      if (char === '\\') {
        output += char;
        escaped = true;
        continue;
      }

      if (char === '"') {
        output += char;
        inString = !inString;
        continue;
      }

      if (inString && char === '\n') {
        output += '\\n';
        continue;
      }

      if (inString && char === '\r') {
        output += '\\r';
        continue;
      }

      output += char;
    }

    return output;
  }

  private parseLooseMinimaxPackage(content: string): MinimaxLLMPackageOutput | null {
    const prompts =
      this.extractLooseJsonStringField(content, 'prompts') ||
      this.extractLooseJsonStringField(content, 'tags') ||
      this.extractLooseJsonStringField(content, 'prompt') ||
      '';
    const lyrics = this.extractLooseJsonStringField(content, 'lyrics') || '';

    if (!prompts || !lyrics) {
      return null;
    }

    return {
      prompts,
      lyrics,
    };
  }

  private extractLooseJsonStringField(content: string, field: string): string | null {
    const fieldMatch = new RegExp(`["']${field}["']\\s*:\\s*["']`, 'i').exec(content);
    if (!fieldMatch) {
      return null;
    }

    const valueStart = fieldMatch.index + fieldMatch[0].length;
    const nextFieldMatch = /,\s*["'][A-Za-z0-9_]+["']\s*:/.exec(content.slice(valueStart));
    const valueEndSearchEnd = nextFieldMatch
      ? valueStart + nextFieldMatch.index
      : content.lastIndexOf('}');
    const rawSegment = content.slice(valueStart, valueEndSearchEnd > valueStart ? valueEndSearchEnd : undefined);
    const lastQuoteIndex = Math.max(rawSegment.lastIndexOf('"'), rawSegment.lastIndexOf("'"));
    const rawValue = (lastQuoteIndex >= 0 ? rawSegment.slice(0, lastQuoteIndex) : rawSegment)
      .replace(/\\n/g, '\n')
      .replace(/\\"/g, '"')
      .trim();

    return rawValue || null;
  }

  private buildTraceInput(
    systemPrompt: string,
    userPrompt: string,
  ): AITextModelInput {
    return {
      provider: this.name,
      systemPrompt,
      userPrompt,
    };
  }

  private attachTraceInput(
    error: unknown,
    input: AITextModelInput,
  ): void {
    if (error && typeof error === 'object') {
      (error as { llmInput?: AITextModelInput }).llmInput = input;
    }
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

}
