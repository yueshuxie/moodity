import { Injectable } from '@nestjs/common';
import {
  EmotionType,
  ScenePreset,
  EMOTION_LABELS,
  SCENE_LABELS,
  isValidEmotionType,
  isValidScenePreset,
} from '../../../common/constants/emotion.constants';
import { MusicGenerationConfig } from '../../../providers/music-provider.interface';
import { PromptOptimizationTarget } from '../../../providers/llm/llm-provider.interface';

@Injectable()
export class PromptBuilderService {
  private readonly providerPromptLimits: Record<PromptOptimizationTarget, number> = {
    suno: 320,
    udio: 480,
    minimax: 700,
    acestep: 320,
  };

  /**
   * 获取情绪标签
   */
  private getEmotionLabel(emotionType: EmotionType | string, locale: string = 'zh'): string {
    return EMOTION_LABELS[emotionType as EmotionType]?.[locale] || emotionType;
  }

  /**
   * 获取场景标签
   */
  private getSceneLabel(scenePreset: ScenePreset | string, locale: string = 'zh'): string {
    return SCENE_LABELS[scenePreset as ScenePreset]?.[locale] || scenePreset;
  }

  buildProviderPrompt(
    config: MusicGenerationConfig,
    targetProvider: PromptOptimizationTarget,
  ): string {
    let prompt: string;

    switch (targetProvider) {
      case 'suno':
        prompt = this.buildSunoPrompt(config);
        break;
      case 'udio':
        prompt = this.buildUdioPrompt(config);
        break;
      case 'minimax':
        prompt = this.buildMinimaxPrompt(config);
        break;
      case 'acestep':
        prompt = this.buildAceStepPrompt(config);
        break;
    }

    return this.truncatePrompt(prompt, this.providerPromptLimits[targetProvider]);
  }

  buildMinimaxAutoLyrics(config: MusicGenerationConfig): string {
    const lyricLanguage = this.detectLyricLanguage(config);
    const seed = this.hashString(
      [
        config.prompt,
        config.emotionTag,
        config.scenePreset,
        config.weather,
        config.timeOfDay,
        config.activity,
        config.location,
        config.style,
      ]
        .filter(Boolean)
        .join('|'),
    );

    if (lyricLanguage === 'zh') {
      return this.buildChineseMinimaxAutoLyrics(config, seed);
    }

    return this.buildEnglishMinimaxAutoLyrics(config, seed);
  }

  /**
   * 构建音乐生成提示词（中文格式）
   * @param config 音乐生成配置
   * @returns 构建后的提示词
   */
  buildMusicPrompt(config: MusicGenerationConfig, separator: string = '. '): string {
    const parts: string[] = [];

    // 1. 情绪
    if (config.emotionTag && isValidEmotionType(config.emotionTag)) {
      const label = this.getEmotionLabel(config.emotionTag, 'zh');
      parts.push(`情绪: ${label}`);
    }

    // 2. 场景
    if (config.scenePreset && isValidScenePreset(config.scenePreset)) {
      const label = this.getSceneLabel(config.scenePreset, 'zh');
      parts.push(`场景: ${label}`);
    }

    // 3. 风格
    if (config.style) {
      parts.push(`风格: ${config.style}`);
    }

    // 4. 乐器
    if (config.instruments?.length) {
      parts.push(`乐器: ${config.instruments.join(', ')}`);
    }

    // 5. 节奏
    if (config.tempo) {
      parts.push(`节奏: ${config.tempo}`);
    }

    // 6. 调式信息
    if (config.bpm) {
      parts.push(`BPM: ${config.bpm}`);
    }

    if (config.key) {
      parts.push(`调性: ${config.key}`);
    }

    if (config.mode) {
      parts.push(`模式: ${config.mode}`);
    }

    if (config.energy !== undefined) {
      parts.push(`能量感: ${this.describeEnergy(config.energy, 'zh')}`);
    }

    if (config.complexity !== undefined) {
      parts.push(`编排复杂度: ${this.describeComplexity(config.complexity, 'zh')}`);
    }

    if (config.moodWeight !== undefined) {
      parts.push(`情绪聚焦: ${this.describeMoodWeight(config.moodWeight, 'zh')}`);
    }

    // 7. 歌词
    if (config.lyrics) {
      parts.push(`歌词: ${config.lyrics}`);
    }

    // 8. 用户原始输入
    parts.push(`描述: ${config.prompt}`);

    return parts.join(separator);
  }

  /**
   * 构建英文格式提示词 (用于 Suno/Udio)
   */
  buildEnglishPrompt(
    config: MusicGenerationConfig,
    separator: string = '. ',
  ): string {
    const parts: string[] = [];

    if (config.emotionTag && isValidEmotionType(config.emotionTag)) {
      const label = this.getEmotionLabel(config.emotionTag, 'en');
      parts.push(`Emotion: ${label}`);
    }

    if (config.scenePreset && isValidScenePreset(config.scenePreset)) {
      const label = this.getSceneLabel(config.scenePreset, 'en');
      parts.push(`Scene: ${label}`);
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
      parts.push(`Energy: ${this.describeEnergy(config.energy, 'en')}`);
    }

    if (config.complexity !== undefined) {
      parts.push(`Arrangement complexity: ${this.describeComplexity(config.complexity, 'en')}`);
    }

    if (config.moodWeight !== undefined) {
      parts.push(`Emotional focus: ${this.describeMoodWeight(config.moodWeight, 'en')}`);
    }

    parts.push(`Description: ${config.prompt}`);

    return parts.join(separator);
  }

  private buildSunoPrompt(config: MusicGenerationConfig): string {
    const parts: string[] = [];
    const emotion = this.getEnglishEmotion(config.emotionTag);
    const scene = this.getEnglishScene(config.scenePreset);
    const description = this.cleanDescription(config.prompt);

    if (emotion) {
      parts.push(`${emotion} instrumental mood`);
    }

    if (config.style) {
      parts.push(`${config.style} style`);
    }

    if (scene) {
      parts.push(`${scene} atmosphere`);
    }

    if (config.instruments?.length) {
      parts.push(`featuring ${config.instruments.join(', ')}`);
    }

    if (config.tempo) {
      parts.push(`${config.tempo} tempo`);
    }

    if (config.bpm) {
      parts.push(`${config.bpm} BPM`);
    }

    if (config.energy !== undefined) {
      parts.push(`${this.describeEnergy(config.energy, 'en')} energy`);
    }

    if (description) {
      parts.push(description);
    }

    return parts.join('. ');
  }

  private buildUdioPrompt(config: MusicGenerationConfig): string {
    const parts: string[] = [];
    const emotion = this.getEnglishEmotion(config.emotionTag);
    const scene = this.getEnglishScene(config.scenePreset);
    const description = this.cleanDescription(config.prompt);

    if (emotion || config.style) {
      const intro: string[] = ['A'];

      if (emotion) {
        intro.push(emotion);
      }

      if (config.style) {
        intro.push(config.style);
      }

      intro.push('track');
      parts.push(intro.join(' '));
    }

    if (config.instruments?.length) {
      parts.push(`with ${config.instruments.join(', ')}`);
    }

    if (scene) {
      parts.push(`set in a ${scene} atmosphere`);
    }

    if (config.tempo) {
      parts.push(`with a ${config.tempo} tempo`);
    }

    if (config.bpm) {
      parts.push(`around ${config.bpm} BPM`);
    }

    if (config.energy !== undefined) {
      parts.push(`with ${this.describeEnergy(config.energy, 'en')} energy`);
    }

    if (description) {
      parts.push(description);
    }

    return parts.join('. ');
  }

  private buildMinimaxPrompt(config: MusicGenerationConfig): string {
    const parts: string[] = [];
    const emotion = this.getEnglishEmotion(config.emotionTag);
    const scene = this.getEnglishScene(config.scenePreset);
    const description = this.cleanDescription(config.prompt);
    const requestedDuration = this.getRequestedDurationSeconds(config);

    if (emotion) {
      parts.push(`Emotion: ${emotion}`);
    }

    if (scene) {
      parts.push(`Scene: ${scene}`);
    }

    if (config.style) {
      parts.push(`Style: ${config.style}`);
    }

    if (config.instruments?.length) {
      parts.push(`Instrumentation: ${config.instruments.join(', ')}`);
    }

    if (config.tempo) {
      parts.push(`Tempo: ${config.tempo}`);
    }

    if (requestedDuration) {
      parts.push(`Target length: ${this.describeTargetDuration(requestedDuration)}`);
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
      parts.push(`Energy: ${this.describeEnergy(config.energy, 'en')}`);
    }

    if (config.complexity !== undefined) {
      parts.push(`Arrangement complexity: ${this.describeComplexity(config.complexity, 'en')}`);
    }

    if (config.moodWeight !== undefined) {
      parts.push(`Emotional focus: ${this.describeMoodWeight(config.moodWeight, 'en')}`);
    }

    if (config.lyrics?.trim()) {
      parts.push('Lyrics are supplied separately, focus on arrangement and emotion');
    }

    if (description) {
      parts.push(`Description: ${description}`);
    }

    return parts.join('. ');
  }

  private buildAceStepPrompt(config: MusicGenerationConfig): string {
    const tags: string[] = [];
    const emotion = this.getEnglishEmotion(config.emotionTag);
    const scene = this.getEnglishScene(config.scenePreset);
    const description = this.cleanDescription(config.prompt);

    if (emotion) {
      tags.push(emotion);
    }

    if (config.style) {
      tags.push(config.style);
    }

    if (scene) {
      tags.push(`${scene} atmosphere`);
    }

    if (config.instruments?.length) {
      tags.push(...config.instruments);
    }

    if (config.tempo) {
      tags.push(`${config.tempo} tempo`);
    }

    if (config.bpm) {
      tags.push(`${config.bpm} BPM`);
    }

    if (config.key) {
      tags.push(`${config.key} key`);
    }

    if (config.mode) {
      tags.push(`${config.mode} mode`);
    }

    if (config.energy !== undefined) {
      tags.push(`${this.describeEnergy(config.energy, 'en')} energy`);
    }

    if (config.complexity !== undefined) {
      tags.push(this.describeComplexity(config.complexity, 'en'));
    }

    if (!config.lyrics?.trim()) {
      tags.push('instrumental', 'no vocals');
    }

    if (description) {
      tags.push(description);
    }

    return [...new Set(tags)].join(', ');
  }

  private getEnglishEmotion(emotionType?: EmotionType | string): string | undefined {
    if (!emotionType || !isValidEmotionType(emotionType)) {
      return undefined;
    }

    return this.getEmotionLabel(emotionType, 'en');
  }

  private getEnglishScene(scenePreset?: ScenePreset | string): string | undefined {
    if (!scenePreset || !isValidScenePreset(scenePreset)) {
      return undefined;
    }

    return this.getSceneLabel(scenePreset, 'en');
  }

  private cleanDescription(prompt: string): string {
    return prompt.replace(/\s+/g, ' ').trim();
  }

  private truncatePrompt(prompt: string, maxLength: number): string {
    if (prompt.length <= maxLength) {
      return prompt;
    }

    return `${prompt.slice(0, maxLength - 3).trimEnd()}...`;
  }

  private describeEnergy(value: number, locale: 'zh' | 'en'): string {
    if (value < 0.35) {
      return locale === 'zh' ? '低' : 'low';
    }

    if (value < 0.7) {
      return locale === 'zh' ? '中等' : 'medium';
    }

    return locale === 'zh' ? '高' : 'high';
  }

  private describeComplexity(value: number, locale: 'zh' | 'en'): string {
    if (value <= 2) {
      return locale === 'zh' ? '简洁' : 'simple arrangement';
    }

    if (value <= 3) {
      return locale === 'zh' ? '适中' : 'moderate arrangement';
    }

    return locale === 'zh' ? '丰富' : 'rich arrangement';
  }

  private describeMoodWeight(value: number, locale: 'zh' | 'en'): string {
    if (value < 0.45) {
      return locale === 'zh' ? '轻度' : 'subtle';
    }

    if (value < 0.75) {
      return locale === 'zh' ? '平衡' : 'balanced';
    }

    return locale === 'zh' ? '强烈' : 'intense';
  }

  private buildChineseMinimaxAutoLyrics(config: MusicGenerationConfig, seed: number): string {
    const targetLineCount = this.getTargetLyricLineCount(config);
    return this.buildModernChineseMinimaxLyrics(config, seed, targetLineCount);
  }

  private buildEnglishMinimaxAutoLyrics(config: MusicGenerationConfig, seed: number): string {
    const targetLineCount = this.getTargetLyricLineCount(config);
    return this.buildModernEnglishMinimaxLyrics(config, seed, targetLineCount);
  }

  private buildChineseContextCandidates(config: MusicGenerationConfig): string[] {
    const candidates: string[] = [];
    const weather = (config.weather || '').toLowerCase();
    const timeOfDay = (config.timeOfDay || '').toLowerCase();
    const activity = (config.activity || '').toLowerCase();
    const location = (config.location || '').toLowerCase();

    if (weather.includes('rain') || config.weather?.includes('雨')) {
      candidates.push('雨点在窗边敲着今天的节拍', '潮湿的晚风把心事吹得很轻');
    }
    if (weather.includes('sun') || config.weather?.includes('晴')) {
      candidates.push('晴光沿着街角慢慢铺开', '阳光把今天照得有一点发亮');
    }
    if (weather.includes('cloud') || config.weather?.includes('阴')) {
      candidates.push('灰云把城市调成安静的底色', '天色轻轻压低了今天的声音');
    }
    if (weather.includes('snow') || config.weather?.includes('雪')) {
      candidates.push('雪落下来像一句没说完的话', '冷空气把世界轻轻按成慢拍');
    }

    if (timeOfDay.includes('late') || timeOfDay.includes('night') || config.timeOfDay?.includes('深夜')) {
      candidates.push('深夜的路灯把脚步拉得很长', '夜色把呼吸和街景都放得很慢');
    }
    if (timeOfDay.includes('morning') || config.timeOfDay?.includes('清晨')) {
      candidates.push('清晨的风把城市轻轻叫醒', '晨光刚好落在还没说出口的心情上');
    }
    if (timeOfDay.includes('rush') || config.timeOfDay?.includes('高峰')) {
      candidates.push('拥挤的人潮推着今天继续向前', '高峰时刻的脚步把街道敲得很密');
    }
    if (timeOfDay.includes('evening') || config.timeOfDay?.includes('傍晚')) {
      candidates.push('傍晚的天边把心情染成柔和的颜色', '暮色在楼群之间慢慢落稳');
    }

    if (activity.includes('commut') || config.activity?.includes('通勤')) {
      candidates.push('回家的列车轻轻晃过站台', '通勤路上的风把疲惫吹得更远');
    }
    if (activity.includes('work') || config.activity?.includes('工作')) {
      candidates.push('屏幕的微光还停在眼底', '忙完的心跳终于学会慢下来');
    }
    if (activity.includes('walk') || config.activity?.includes('散步')) {
      candidates.push('脚步在路边落成缓慢的回声', '一段安静的路刚好适合把心情摊开');
    }
    if (activity.includes('rest') || activity.includes('sleep') || config.activity?.includes('休息')) {
      candidates.push('房间的光线刚好适合把声音放轻', '这一刻的安静像水一样慢慢铺开');
    }

    if (location.includes('subway') || config.location?.includes('地铁')) {
      candidates.push('地铁的轨迹在耳边低低回响');
    }
    if (location.includes('street') || config.location?.includes('街')) {
      candidates.push('街角的风把城市吹成细碎的和声');
    }
    if (location.includes('room') || location.includes('bed') || config.location?.includes('房间')) {
      candidates.push('房间里只剩呼吸和一点点微光');
    }
    if (location.includes('cafe') || config.location?.includes('咖啡')) {
      candidates.push('杯沿的热气把时间放得更柔软');
    }

    if (config.scenePreset === ScenePreset.COFFEE_SHOP) {
      candidates.push('咖啡的热气把这一刻轻轻托住');
    }
    if (config.scenePreset === ScenePreset.SLEEP) {
      candidates.push('灯光慢慢沉下去，世界也跟着安静');
    }
    if (config.scenePreset === ScenePreset.WORKOUT) {
      candidates.push('身体里的节拍正一点一点被点亮');
    }
    if (config.scenePreset === ScenePreset.MEDITATION) {
      candidates.push('空气像水一样在耳边缓缓流动');
    }

    candidates.push('这一刻的空气正贴近心跳');
    return candidates;
  }

  private buildChineseEmotionCandidates(config: MusicGenerationConfig): string[] {
    switch (config.emotionTag) {
      case EmotionType.HAPPY:
        return ['把笑意悄悄唱进今天的风里', '心里的亮光正跟着节拍摇晃'];
      case EmotionType.CALM:
        return ['让心跳和空气一起慢下来', '把喧闹慢慢折成安静的呼吸'];
      case EmotionType.SAD:
        return ['把难过放进更轻一点的呼吸', '想念在安静里一点一点晕开'];
      case EmotionType.ENERGETIC:
        return ['让脚步跟着鼓点继续向前', '身体里的热度正把沉闷推开'];
      case EmotionType.ROMANTIC:
        return ['靠近的温度让夜色都变得柔软', '喜欢像月光一样落在肩头'];
      case EmotionType.MELANCHOLY:
        return ['旧梦在晚风里轻轻回身', '忧郁像微光一样停在眼底'];
      case EmotionType.HOPEFUL:
        return ['天边的光正一点点靠近', '心里的愿望开始学着发亮'];
      case EmotionType.ANXIOUS:
        return ['把急促的心绪慢慢唱得柔和', '不安在旋律里学着松开手'];
      default:
        return ['把此刻的情绪轻轻唱开', '让心里的波纹慢慢变成旋律'];
    }
  }

  private buildChineseThemeCandidates(config: MusicGenerationConfig): string[] {
    const theme = this.extractChineseTheme(config.prompt);
    if (theme) {
      return [
        `把${theme}轻轻唱成一点微光`,
        `让${theme}在耳边慢慢靠近`,
        `${theme}在这一段旋律里慢慢落稳`,
      ];
    }

    return ['把这一刻轻轻唱成一点微光', '让心事在旋律里慢慢落稳'];
  }

  private buildChineseClosingCandidates(config: MusicGenerationConfig): string[] {
    switch (config.emotionTag) {
      case EmotionType.HAPPY:
        return ['今天的心情值得慢慢发亮', '就这样把世界轻轻点亮'];
      case EmotionType.CALM:
        return ['让世界在这一刻慢慢安静', '今夜只需要温柔地呼吸'];
      case EmotionType.SAD:
        return ['让想念在风里慢慢退场', '把沉重留给远一点的夜色'];
      case EmotionType.ENERGETIC:
        return ['把明亮继续留在下一步里', '这一拍之后还会有新的光'];
      case EmotionType.ROMANTIC:
        return ['让靠近的心意慢慢停在这里', '连空气都替我们轻声回应'];
      case EmotionType.MELANCHOLY:
        return ['让旧梦在回声里慢慢散开', '把温柔留给还没说完的话'];
      case EmotionType.HOPEFUL:
        return ['把明天轻轻放进这一句歌里', '下一束光会在不远处等你'];
      case EmotionType.ANXIOUS:
        return ['把紧绷交给晚风慢慢带走', '这一刻先允许自己慢下来'];
      default:
        return ['让这一刻陪着我们慢慢走远', '把情绪交给旋律轻轻托住'];
    }
  }

  private buildEnglishContextCandidates(config: MusicGenerationConfig): string[] {
    const candidates: string[] = [];
    const weather = (config.weather || '').toLowerCase();
    const timeOfDay = (config.timeOfDay || '').toLowerCase();
    const activity = (config.activity || '').toLowerCase();
    const location = (config.location || '').toLowerCase();

    if (weather.includes('rain')) {
      candidates.push('Rain taps a rhythm on the window tonight', 'Wet air turns the city into a softer light');
    }
    if (weather.includes('sun')) {
      candidates.push('Sunlight spills slowly across the street', 'The day feels bright enough to sing along');
    }
    if (weather.includes('cloud')) {
      candidates.push('Clouds mute the skyline into a quiet shade', 'The sky lowers gently over the city noise');
    }
    if (weather.includes('snow')) {
      candidates.push('Snow falls down like a half-finished thought', 'Cold air slows the world into a softer pace');
    }

    if (timeOfDay.includes('late') || timeOfDay.includes('night')) {
      candidates.push('Late-night lights stretch long across the road', 'The city breathes slower under midnight glow');
    }
    if (timeOfDay.includes('morning')) {
      candidates.push('Morning wind wakes the corners of the town', 'Daybreak lands softly on an open heart');
    }
    if (timeOfDay.includes('rush')) {
      candidates.push('Rush-hour footsteps crowd the edge of time', 'The moving crowd keeps pushing through the noise');
    }
    if (timeOfDay.includes('evening')) {
      candidates.push('Evening color settles over the glass', 'Dusk folds gently into the lines of home');
    }

    if (activity.includes('commut')) {
      candidates.push('The train sways gently on the way back home', 'Commuting shadows drift beside the glass');
    }
    if (activity.includes('work')) {
      candidates.push('Screenlight still lingers at the edge of sight', 'A tired heartbeat finally starts to slow');
    }
    if (activity.includes('walk')) {
      candidates.push('My footsteps echo softly down the block', 'A quiet road opens room for everything');
    }
    if (activity.includes('rest') || activity.includes('sleep')) {
      candidates.push('Room light fades into an easier hush', 'This stillness feels ready to hold a song');
    }

    if (location.includes('subway')) {
      candidates.push('Subway rails hum low beneath the night');
    }
    if (location.includes('street')) {
      candidates.push('Street wind breaks the city into harmony');
    }
    if (location.includes('room') || location.includes('bed')) {
      candidates.push('This room is lit by breath and a little glow');
    }
    if (location.includes('cafe')) {
      candidates.push('Coffee steam keeps this moment warm and slow');
    }

    if (config.scenePreset === ScenePreset.COFFEE_SHOP) {
      candidates.push('Coffee warmth holds up the weight of now');
    }
    if (config.scenePreset === ScenePreset.SLEEP) {
      candidates.push('The room grows dim and lets the noise fall through');
    }
    if (config.scenePreset === ScenePreset.WORKOUT) {
      candidates.push('A brighter pulse keeps rising through the body');
    }
    if (config.scenePreset === ScenePreset.MEDITATION) {
      candidates.push('The air moves slow like water near the skin');
    }

    candidates.push('The air around this moment leans into the heart');
    return candidates;
  }

  private buildEnglishEmotionCandidates(config: MusicGenerationConfig): string[] {
    switch (config.emotionTag) {
      case EmotionType.HAPPY:
        return ['A hidden smile keeps dancing through the beat', 'Something bright inside me starts to move'];
      case EmotionType.CALM:
        return ['Let the heartbeat settle with the air', 'All the noise can fade into a slower breath'];
      case EmotionType.SAD:
        return ['Let the sorrow thin into the quiet', 'Missing you turns soft around the edges'];
      case EmotionType.ENERGETIC:
        return ['Every step keeps catching fire in the rhythm', 'A pulse of light keeps driving through my chest'];
      case EmotionType.ROMANTIC:
        return ['The warmth between us softens all the dark', 'Closeness falls like moonlight on my skin'];
      case EmotionType.MELANCHOLY:
        return ['Old dreams keep turning back into the wind', 'Melancholy glows low behind the eyes'];
      case EmotionType.HOPEFUL:
        return ['A distant light keeps drawing closer now', 'The future starts to shimmer in my hands'];
      case EmotionType.ANXIOUS:
        return ['Let the restless edges loosen with the song', 'The tension learns to open into air'];
      default:
        return ['Let this feeling open into melody', 'The heart can turn its waves into a song'];
    }
  }

  private buildEnglishThemeCandidates(config: MusicGenerationConfig): string[] {
    const theme = this.extractEnglishTheme(config.prompt);
    if (theme) {
      return [
        `Turn ${theme} into a glow I can sing`,
        `Let ${theme} drift closer through the sound`,
        `${theme} settles softly inside this melody`,
      ];
    }

    return [
      'Turn this moment into a glow I can sing',
      'Let this feeling settle softly in the sound',
    ];
  }

  private buildEnglishClosingCandidates(config: MusicGenerationConfig): string[] {
    switch (config.emotionTag) {
      case EmotionType.HAPPY:
        return ['This kind of light deserves to stay a while', 'Tonight the world can bloom a little more'];
      case EmotionType.CALM:
        return ['Let the whole world slow with me tonight', 'For now, a softer breath is enough'];
      case EmotionType.SAD:
        return ['Let the dark grow lighter as it fades', 'Leave the weight to a farther part of night'];
      case EmotionType.ENERGETIC:
        return ['Keep the brightness moving into the next step', 'There is more light waiting after this beat'];
      case EmotionType.ROMANTIC:
        return ['Let this closeness rest exactly here', 'Even the air is answering us now'];
      case EmotionType.MELANCHOLY:
        return ['Let the old echo loosen into the dark', 'Keep the tenderness inside what was unsaid'];
      case EmotionType.HOPEFUL:
        return ['Set tomorrow gently inside this song', 'The next piece of light is not far away'];
      case EmotionType.ANXIOUS:
        return ['Let the tightness loosen in the wind', 'For now, it is enough to slow down'];
      default:
        return ['Let this moment carry us a little farther', 'Give this feeling to the melody and breathe'];
    }
  }

  private detectLyricLanguage(config: MusicGenerationConfig): 'zh' | 'en' {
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

  private extractChineseTheme(prompt: string): string | null {
    const cleaned = prompt.replace(/\s+/g, '').replace(/[，。！？、,.!?]/g, '');
    if (!/[\u4e00-\u9fff]/.test(cleaned)) {
      return null;
    }

    return cleaned.slice(0, 8) || null;
  }

  private extractEnglishTheme(prompt: string): string | null {
    const words = prompt
      .replace(/[^a-zA-Z0-9\s'-]/g, ' ')
      .split(/\s+/)
      .map((word) => word.trim())
      .filter(Boolean)
      .slice(0, 4);

    if (!words.length) {
      return null;
    }

    return words.join(' ').toLowerCase();
  }

  private joinLyricsLines(
    lines: string[],
    language: 'zh' | 'en',
    targetLineCount: number,
  ): string {
    const finalLines = lines
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, targetLineCount);

    while (finalLines.length > 4 && finalLines.join('\n').length > 600) {
      finalLines.pop();
    }

    const lyrics = finalLines.join('\n');

    if (lyrics.length >= 10) {
      return lyrics.trim();
    }

    return this.buildFallbackLyrics(language, targetLineCount);
  }

  private buildDurationAwareLyricsLines(
    candidateGroups: string[][],
    seed: number,
    targetLineCount: number,
  ): string[] {
    const lines: string[] = [];

    for (let i = 0; i < targetLineCount; i += 1) {
      const group = candidateGroups[i % candidateGroups.length];
      const line = this.pickDistinct(group, seed + i * 13, lines);
      if (line) {
        lines.push(line);
      }
    }

    return lines;
  }

  private buildModernChineseMinimaxLyrics(
    config: MusicGenerationConfig,
    seed: number,
    targetLineCount: number,
  ): string {
    const hook = this.pick(this.buildChineseHookCandidates(config), seed + 101);
    const hookReply = this.pick(this.buildChineseHookReplyCandidates(config), seed + 102);
    const verseA = [
      this.pick(this.buildChineseModernOpenerCandidates(config), seed + 1),
      this.pick(this.buildChineseModernEmotionCandidates(config), seed + 2),
      this.pick(this.buildChineseModernThemeCandidates(config), seed + 3),
      this.pick(this.buildChineseModernTransitionCandidates(config), seed + 4),
    ];
    const verseB = [
      this.pick(this.buildChineseModernSecondVerseCandidates(config), seed + 5),
      this.pick(this.buildChineseModernResolutionCandidates(config), seed + 6),
    ];
    const bridge = [
      this.pick(this.buildChineseModernBridgeCandidates(config), seed + 7),
      this.pick(this.buildChineseModernBridgeEndingCandidates(config), seed + 8),
    ];

    if (targetLineCount >= 10) {
      return this.joinLyricsLines(
        [
          '[verse]',
          ...verseA,
          '[chorus]',
          hook,
          hookReply,
          '[verse]',
          ...verseB,
          '[chorus]',
          hook,
          hookReply,
        ],
        'zh',
        14,
      );
    }

    if (targetLineCount >= 8) {
      return this.joinLyricsLines(
        ['[verse]', ...verseA.slice(0, 3), '[chorus]', hook, hookReply, '[bridge]', ...bridge],
        'zh',
        12,
      );
    }

    if (targetLineCount >= 6) {
      return this.joinLyricsLines(
        [...verseA.slice(0, 3), hook, hookReply, this.pick(this.buildChineseModernResolutionCandidates(config), seed + 9)],
        'zh',
        8,
      );
    }

    return this.joinLyricsLines([...verseA.slice(0, 2), hook, hookReply], 'zh', 6);
  }

  private buildModernEnglishMinimaxLyrics(
    config: MusicGenerationConfig,
    seed: number,
    targetLineCount: number,
  ): string {
    const hook = this.pick(this.buildEnglishHookCandidates(config), seed + 101);
    const hookReply = this.pick(this.buildEnglishHookReplyCandidates(config), seed + 102);
    const verseA = [
      this.pick(this.buildEnglishModernOpenerCandidates(config), seed + 1),
      this.pick(this.buildEnglishModernEmotionCandidates(config), seed + 2),
      this.pick(this.buildEnglishModernThemeCandidates(config), seed + 3),
      this.pick(this.buildEnglishModernTransitionCandidates(config), seed + 4),
    ];
    const verseB = [
      this.pick(this.buildEnglishModernSecondVerseCandidates(config), seed + 5),
      this.pick(this.buildEnglishModernResolutionCandidates(config), seed + 6),
    ];
    const bridge = [
      this.pick(this.buildEnglishModernBridgeCandidates(config), seed + 7),
      this.pick(this.buildEnglishModernBridgeEndingCandidates(config), seed + 8),
    ];

    if (targetLineCount >= 10) {
      return this.joinLyricsLines(
        [
          '[verse]',
          ...verseA,
          '[chorus]',
          hook,
          hookReply,
          '[verse]',
          ...verseB,
          '[chorus]',
          hook,
          hookReply,
        ],
        'en',
        14,
      );
    }

    if (targetLineCount >= 8) {
      return this.joinLyricsLines(
        ['[verse]', ...verseA.slice(0, 3), '[chorus]', hook, hookReply, '[bridge]', ...bridge],
        'en',
        12,
      );
    }

    if (targetLineCount >= 6) {
      return this.joinLyricsLines(
        [...verseA.slice(0, 3), hook, hookReply, this.pick(this.buildEnglishModernResolutionCandidates(config), seed + 9)],
        'en',
        8,
      );
    }

    return this.joinLyricsLines([...verseA.slice(0, 2), hook, hookReply], 'en', 6);
  }

  private buildChineseModernOpenerCandidates(config: MusicGenerationConfig): string[] {
    const candidates: string[] = ['今天的风吹得心里有点乱', '这一路回来我话比平时更少', '夜已经很深我还是没睡意'];
    if (config.weather?.includes('雨') || (config.weather || '').toLowerCase().includes('rain')) {
      candidates.unshift('下雨还在窗边下个不停');
    }
    if (config.timeOfDay?.includes('深夜') || (config.timeOfDay || '').toLowerCase().includes('night')) {
      candidates.unshift('夜已经很深我还是没睡意');
    }
    if (config.activity?.includes('通勤') || (config.activity || '').toLowerCase().includes('commut')) {
      candidates.push('刚下车的时候城市还没安静');
    }
    return [...new Set(candidates)];
  }

  private buildChineseModernEmotionCandidates(config: MusicGenerationConfig): string[] {
    switch (config.emotionTag) {
      case EmotionType.HAPPY:
        return ['今天的心情想跟着节拍一起亮起来', '我想把一点开心唱给现在的自己'];
      case EmotionType.CALM:
        return ['我只想让呼吸和旋律都慢一点', '这一刻不想再和世界争个输赢'];
      case EmotionType.SAD:
        return ['有些情绪到了晚上还是放不下去', '我想把难过慢慢唱轻一点'];
      case EmotionType.ENERGETIC:
        return ['身体里的节拍还想继续往前冲', '我想让这一首歌把自己点亮'];
      case EmotionType.ROMANTIC:
        return ['你留下的温度还停在我的手心', '我想把喜欢写进一句简单的旋律'];
      case EmotionType.MELANCHOLY:
        return ['旧情绪又在安静的时候慢慢回来', '我想让心里的空白有个声音陪着'];
      case EmotionType.HOPEFUL:
        return ['再难的心情也想给明天留一点光', '我想把这一刻唱成慢慢变好的样子'];
      case EmotionType.ANXIOUS:
        return ['心跳有点快我想先让自己慢下来', '我想借这首歌把紧绷一点点放开'];
      default:
        return ['我想让这首歌刚好说出现在的心情', '有些话不想解释只想轻轻唱出来'];
    }
  }

  private buildChineseModernThemeCandidates(config: MusicGenerationConfig): string[] {
    const theme = this.extractChineseTheme(config.prompt);
    if (theme) {
      return [`如果${theme}也能被旋律接住就好了`, `想把${theme}慢慢唱进这一段副歌里`];
    }
    return ['如果今晚的心事能被旋律接住就好了', '想把现在的感觉慢慢唱进副歌里'];
  }

  private buildChineseModernTransitionCandidates(_config: MusicGenerationConfig): string[] {
    return ['别太快结束 让我再多听一会儿', '别急着过去 让我把这一刻唱完整'];
  }

  private buildChineseModernSecondVerseCandidates(_config: MusicGenerationConfig): string[] {
    return ['也许很多答案不会马上有回应', '有些沉默其实也需要一点背景音'];
  }

  private buildChineseModernResolutionCandidates(_config: MusicGenerationConfig): string[] {
    return ['但这一首歌至少能陪我把这一晚走完', '至少这一段旋律会陪我把夜晚听完'];
  }

  private buildChineseModernBridgeCandidates(_config: MusicGenerationConfig): string[] {
    return ['如果明天醒来心情还是一样', '如果故事还没走到想要的地方'];
  }

  private buildChineseModernBridgeEndingCandidates(_config: MusicGenerationConfig): string[] {
    return ['那就让这一拍先替我抱紧自己', '我想先把呼吸放回温柔的节奏里'];
  }

  private buildChineseHookCandidates(config: MusicGenerationConfig): string[] {
    if (config.weather?.includes('雨') || (config.weather || '').toLowerCase().includes('rain')) {
      return ['想听一首歌 把夜晚唱长一点', '想听一首歌 让雨声没那么冷'];
    }
    return ['想听一首歌 把夜晚唱长一点', '想听一首歌 让心情慢慢落稳'];
  }

  private buildChineseHookReplyCandidates(_config: MusicGenerationConfig): string[] {
    return ['把没说出口的话 都放进回声里面', '让还没放下的心事 慢慢跟着旋律走远'];
  }

  private buildEnglishModernOpenerCandidates(config: MusicGenerationConfig): string[] {
    const candidates: string[] = ['The night is quiet but my head is still loud', 'I got home and the city still feels unfinished', 'I do not really want silence right now'];
    if ((config.weather || '').toLowerCase().includes('rain')) {
      candidates.unshift('Rain keeps tapping on the window again');
    }
    if ((config.timeOfDay || '').toLowerCase().includes('night')) {
      candidates.unshift('It is late and I am still awake');
    }
    return [...new Set(candidates)];
  }

  private buildEnglishModernEmotionCandidates(config: MusicGenerationConfig): string[] {
    switch (config.emotionTag) {
      case EmotionType.HAPPY:
        return ['I want this feeling to keep moving with the beat', 'Something bright in me wants to sing out loud'];
      case EmotionType.CALM:
        return ['I just want the song to help me slow my breathing', 'For a minute I do not need the world to rush'];
      case EmotionType.SAD:
        return ['Some feelings still stay heavy after midnight', 'I want this song to make the sadness lighter'];
      case EmotionType.ENERGETIC:
        return ['There is still a pulse in me that wants to run', 'I want this song to turn the lights back on'];
      case EmotionType.ROMANTIC:
        return ['Your warmth is still sitting on my skin tonight', 'I want to sing this feeling in a simple line'];
      case EmotionType.MELANCHOLY:
        return ['Old thoughts keep showing up when it gets quiet', 'I need a voice to sit inside the empty space'];
      case EmotionType.HOPEFUL:
        return ['I still want to leave a little light for tomorrow', 'Maybe this song can sound like getting better'];
      case EmotionType.ANXIOUS:
        return ['My heartbeat is fast and I want to slow it down', 'I want this song to help the tension let go'];
      default:
        return ['I want this song to sound like how I feel right now', 'Some feelings are easier to sing than explain'];
    }
  }

  private buildEnglishModernThemeCandidates(config: MusicGenerationConfig): string[] {
    const theme = this.extractEnglishTheme(config.prompt);
    if (theme) {
      return [`Maybe ${theme} can settle inside this melody`, `I want to sing ${theme} like it can finally breathe`];
    }
    return ['Maybe this moment can settle inside the melody', 'I want to sing this feeling until it can breathe'];
  }

  private buildEnglishModernTransitionCandidates(_config: MusicGenerationConfig): string[] {
    return ['Do not let it end before I hear myself clearly', 'Stay here a little longer and let the chorus land'];
  }

  private buildEnglishModernSecondVerseCandidates(_config: MusicGenerationConfig): string[] {
    return ['Maybe answers do not have to come tonight', 'Some silence still needs a song behind it'];
  }

  private buildEnglishModernResolutionCandidates(_config: MusicGenerationConfig): string[] {
    return ['But this song can still walk me through the dark', 'At least this melody can carry me through tonight'];
  }

  private buildEnglishModernBridgeCandidates(_config: MusicGenerationConfig): string[] {
    return ['If tomorrow still feels the same when I wake up', 'If the story still has not found the right ending'];
  }

  private buildEnglishModernBridgeEndingCandidates(_config: MusicGenerationConfig): string[] {
    return ['Let this beat hold me together for now', 'I just want the rhythm to carry me gently'];
  }

  private buildEnglishHookCandidates(config: MusicGenerationConfig): string[] {
    if ((config.weather || '').toLowerCase().includes('rain')) {
      return ['Play me a song and make the night feel longer', 'Play me a song and make the rain feel warmer'];
    }
    return ['Play me a song and make the night feel longer', 'Play me a song until my heart sits still'];
  }

  private buildEnglishHookReplyCandidates(_config: MusicGenerationConfig): string[] {
    return ['Put every unsaid word inside the echo', 'Let the parts I could not say drift with the melody'];
  }

  private pickDistinct(candidates: string[], seed: number, usedLines: string[]): string {
    if (!candidates.length) {
      return '';
    }

    const startIndex = Math.abs(seed) % candidates.length;

    for (let offset = 0; offset < candidates.length; offset += 1) {
      const candidate = candidates[(startIndex + offset) % candidates.length];
      if (candidate && !usedLines.includes(candidate)) {
        return candidate;
      }
    }

    return candidates[startIndex];
  }

  private getTargetLyricLineCount(config: MusicGenerationConfig): number {
    const duration = this.getRequestedDurationSeconds(config);

    if (duration >= 210) {
      return 12;
    }

    if (duration >= 150) {
      return 10;
    }

    if (duration >= 90) {
      return 8;
    }

    return 6;
  }

  private getRequestedDurationSeconds(config: MusicGenerationConfig): number {
    if (config.duration && Number.isFinite(config.duration)) {
      return Math.max(30, Math.min(240, Math.round(config.duration)));
    }

    const prompt = config.prompt?.toLowerCase().trim();
    if (!prompt) {
      return 180;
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

    return 180;
  }

  private describeTargetDuration(durationSeconds: number): string {
    if (durationSeconds >= 210) {
      return 'a full-length song approaching 4 minutes';
    }

    if (durationSeconds >= 150) {
      return 'a full-length song around 3 minutes';
    }

    if (durationSeconds >= 90) {
      return 'an extended song around 2 minutes';
    }

    return 'a concise song around 1 minute';
  }

  private buildFallbackLyrics(language: 'zh' | 'en', targetLineCount: number): string {
    const zhLines = [
      '夜色把心情轻轻唱开',
      '风把故事吹成微光',
      '这一刻和世界慢慢靠近',
      '让呼吸落进温柔的节拍',
      '窗外的灯火还在静静流动',
      '心里的回声慢慢跟上旋律',
      '把没说完的话唱得更轻',
      '让时间陪着情绪慢慢展开',
      '这一句歌会把夜色唱暖一点',
      '也把明天轻轻放进余音里',
    ];
    const enLines = [
      'Night turns this feeling into song',
      'Wind folds the story into glow',
      'This moment moves a little closer now',
      'Breathing lands inside a softer beat',
      'City lights keep drifting through the dark',
      'The heart begins to follow every line',
      'What stayed unsaid turns gentle in the sound',
      'Time lets the melody open a little more',
      'This song keeps the night a little warmer',
      'And leaves a softer light for what comes next',
    ];

    const source = language === 'zh' ? zhLines : enLines;
    return source.slice(0, targetLineCount).join('\n');
  }

  private hashString(value: string): number {
    let hash = 0;

    for (let i = 0; i < value.length; i += 1) {
      hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
    }

    return hash;
  }

  private pick(candidates: string[], seed: number): string {
    if (!candidates.length) {
      return '';
    }

    return candidates[Math.abs(seed) % candidates.length];
  }
}
