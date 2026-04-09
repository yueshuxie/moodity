import {
  DEFAULT_THEME,
  EMOTION_LABELS,
  EMOTION_THEMES,
  EmotionType,
  SCENE_LABELS,
  ScenePreset,
} from './emotion.constants';
import { SupportedLocale } from './locale.constants';

export enum PresetOptionCategory {
  EMOTION = 'emotion',
  SCENE = 'scene',
  STYLE = 'style',
  INSTRUMENT = 'instrument',
  TEMPO = 'tempo',
  WEATHER = 'weather',
  TIME_OF_DAY = 'time_of_day',
}

export interface PresetOptionSeed {
  category: PresetOptionCategory;
  code: string;
  labels: Record<SupportedLocale, string>;
  enabled?: boolean;
  displayOrder: number;
  icon?: string;
  themeId?: string;
  themeVersion?: number;
  primaryColor?: string;
  secondaryColor?: string;
  gradientDirection?: string;
  particleType?: string;
  metadata?: Record<string, unknown>;
}

export const PRESET_MANIFEST_SCOPE = 'presets';

export const DEFAULT_PRESET_MANIFEST = {
  scope: PRESET_MANIFEST_SCOPE,
  version: '1.1.0',
  minAppVersion: '1.0.0',
  lastUpdated: '2026-03-28T00:00:00.000Z',
};

const SCENE_ICONS: Record<ScenePreset, string> = {
  [ScenePreset.COFFEE_SHOP]: '☕',
  [ScenePreset.WORK_FOCUS]: '💼',
  [ScenePreset.SLEEP]: '🌙',
  [ScenePreset.WORKOUT]: '🏃',
  [ScenePreset.MEDITATION]: '🧘',
  [ScenePreset.PARTY]: '🎉',
  [ScenePreset.STUDY]: '🚇',
  [ScenePreset.RELAXATION]: '🌧️',
  [ScenePreset.TRAVEL]: '✈️',
};

const STATIC_PRESET_OPTIONS: PresetOptionSeed[] = [
  {
    category: PresetOptionCategory.STYLE,
    code: 'ambient',
    labels: { zh: '氛围', en: 'Ambient' },
    displayOrder: 1,
    icon: '🌫️',
    metadata: { family: 'mood' },
  },
  {
    category: PresetOptionCategory.STYLE,
    code: 'electronic',
    labels: { zh: '电子', en: 'Electronic' },
    displayOrder: 2,
    icon: '🎹',
    metadata: { family: 'beat' },
  },
  {
    category: PresetOptionCategory.STYLE,
    code: 'classical',
    labels: { zh: '古典', en: 'Classical' },
    displayOrder: 3,
    icon: '🎻',
    metadata: { family: 'orchestral' },
  },
  {
    category: PresetOptionCategory.STYLE,
    code: 'jazz',
    labels: { zh: '爵士', en: 'Jazz' },
    displayOrder: 4,
    icon: '🎺',
    metadata: { family: 'groove' },
  },
  {
    category: PresetOptionCategory.STYLE,
    code: 'folk',
    labels: { zh: '民谣', en: 'Folk' },
    displayOrder: 5,
    icon: '🎸',
    metadata: { family: 'song' },
  },
  {
    category: PresetOptionCategory.STYLE,
    code: 'pop',
    labels: { zh: '流行', en: 'Pop' },
    displayOrder: 6,
    icon: '🎤',
    metadata: { family: 'song' },
  },
  {
    category: PresetOptionCategory.STYLE,
    code: 'rock',
    labels: { zh: '摇滚', en: 'Rock' },
    displayOrder: 7,
    icon: '🤘',
    metadata: { family: 'band' },
  },
  {
    category: PresetOptionCategory.STYLE,
    code: 'hiphop',
    labels: { zh: '嘻哈', en: 'Hip-hop' },
    displayOrder: 8,
    icon: '🎧',
    metadata: { family: 'rhythm' },
  },
  {
    category: PresetOptionCategory.STYLE,
    code: 'rnb',
    labels: { zh: 'R&B', en: 'R&B' },
    displayOrder: 9,
    icon: '🎵',
    metadata: { family: 'groove' },
  },
  {
    category: PresetOptionCategory.STYLE,
    code: 'experimental',
    labels: { zh: '实验', en: 'Experimental' },
    displayOrder: 10,
    icon: '🔬',
    metadata: { family: 'art' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'piano',
    labels: { zh: '钢琴', en: 'Piano' },
    displayOrder: 1,
    icon: '🎹',
    metadata: { family: 'keyboard' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'guitar',
    labels: { zh: '吉他', en: 'Guitar' },
    displayOrder: 2,
    icon: '🎸',
    metadata: { family: 'string' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'violin',
    labels: { zh: '小提琴', en: 'Violin' },
    displayOrder: 3,
    icon: '🎻',
    metadata: { family: 'orchestral' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'saxophone',
    labels: { zh: '萨克斯', en: 'Saxophone' },
    displayOrder: 4,
    icon: '🎷',
    metadata: { family: 'woodwind' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'drums',
    labels: { zh: '鼓', en: 'Drums' },
    displayOrder: 5,
    icon: '🥁',
    metadata: { family: 'rhythm' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'bass',
    labels: { zh: '贝斯', en: 'Bass' },
    displayOrder: 6,
    icon: '🎸',
    metadata: { family: 'string' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'flute',
    labels: { zh: '长笛', en: 'Flute' },
    displayOrder: 7,
    icon: '🪈',
    metadata: { family: 'woodwind' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'synth',
    labels: { zh: '合成器', en: 'Synth' },
    displayOrder: 8,
    icon: '🎛️',
    metadata: { family: 'electronic' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'vocals',
    labels: { zh: '人声', en: 'Vocals' },
    displayOrder: 9,
    icon: '🎤',
    metadata: { family: 'voice' },
  },
  {
    category: PresetOptionCategory.INSTRUMENT,
    code: 'strings',
    labels: { zh: '弦乐', en: 'Strings' },
    displayOrder: 10,
    icon: '🎼',
    metadata: { family: 'orchestral' },
  },
  {
    category: PresetOptionCategory.TEMPO,
    code: 'slow',
    labels: { zh: '缓慢', en: 'Slow' },
    displayOrder: 1,
    icon: '🐢',
    metadata: { minBpm: 50, maxBpm: 80 },
  },
  {
    category: PresetOptionCategory.TEMPO,
    code: 'medium',
    labels: { zh: '中等', en: 'Medium' },
    displayOrder: 2,
    icon: '🚶',
    metadata: { minBpm: 81, maxBpm: 115 },
  },
  {
    category: PresetOptionCategory.TEMPO,
    code: 'fast',
    labels: { zh: '快速', en: 'Fast' },
    displayOrder: 3,
    icon: '🏃',
    metadata: { minBpm: 116, maxBpm: 160 },
  },
  {
    category: PresetOptionCategory.WEATHER,
    code: 'sunny',
    labels: { zh: '晴天', en: 'Sunny' },
    displayOrder: 1,
  },
  {
    category: PresetOptionCategory.WEATHER,
    code: 'rainy',
    labels: { zh: '雨天', en: 'Rainy' },
    displayOrder: 2,
  },
  {
    category: PresetOptionCategory.WEATHER,
    code: 'cloudy',
    labels: { zh: '阴天', en: 'Cloudy' },
    displayOrder: 3,
  },
  {
    category: PresetOptionCategory.WEATHER,
    code: 'snowy',
    labels: { zh: '雪天', en: 'Snowy' },
    displayOrder: 4,
  },
  {
    category: PresetOptionCategory.TIME_OF_DAY,
    code: 'morning',
    labels: { zh: '早晨', en: 'Morning' },
    displayOrder: 1,
  },
  {
    category: PresetOptionCategory.TIME_OF_DAY,
    code: 'afternoon',
    labels: { zh: '午后', en: 'Afternoon' },
    displayOrder: 2,
  },
  {
    category: PresetOptionCategory.TIME_OF_DAY,
    code: 'evening',
    labels: { zh: '傍晚', en: 'Evening' },
    displayOrder: 3,
  },
  {
    category: PresetOptionCategory.TIME_OF_DAY,
    code: 'late_night',
    labels: { zh: '深夜', en: 'Late Night' },
    displayOrder: 4,
  },
];

export function getDefaultPresetOptionSeeds(): PresetOptionSeed[] {
  const emotionSeeds: PresetOptionSeed[] = Object.values(EmotionType).map((emotionType, index) => {
    const theme = EMOTION_THEMES[emotionType] || DEFAULT_THEME;

    return {
      category: PresetOptionCategory.EMOTION,
      code: emotionType,
      labels: EMOTION_LABELS[emotionType],
      displayOrder: index + 1,
      themeId: `emotion-${emotionType}`,
      themeVersion: 1,
      primaryColor: theme.primaryColor,
      secondaryColor: theme.secondaryColor,
      gradientDirection: theme.gradientDirection,
      particleType: 'default',
    };
  });

  const sceneSeeds: PresetOptionSeed[] = Object.values(ScenePreset).map((scenePreset, index) => ({
    category: PresetOptionCategory.SCENE,
    code: scenePreset,
    labels: SCENE_LABELS[scenePreset],
    displayOrder: index + 1,
    icon: SCENE_ICONS[scenePreset],
  }));

  return [...emotionSeeds, ...sceneSeeds, ...STATIC_PRESET_OPTIONS];
}
