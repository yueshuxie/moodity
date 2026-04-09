import { DEFAULT_LOCALE, SupportedLocale } from './locale.constants';

/**
 * 情绪类型枚举 - 统一使用英文作为内部标识
 */
export enum EmotionType {
  HAPPY = 'happy',
  CALM = 'calm',
  SAD = 'sad',
  ENERGETIC = 'energetic',
  ROMANTIC = 'romantic',
  MELANCHOLY = 'melancholy',
  HOPEFUL = 'hopeful',
  ANXIOUS = 'anxious',
}

/**
 * 场景预设枚举
 */
export enum ScenePreset {
  COFFEE_SHOP = 'coffee_shop',
  WORK_FOCUS = 'work_focus',
  SLEEP = 'sleep',
  WORKOUT = 'workout',
  MEDITATION = 'meditation',
  PARTY = 'party',
  STUDY = 'study',
  RELAXATION = 'relaxation',
  TRAVEL = 'travel',
}

/**
 * 情绪多语言标签映射
 */
export const EMOTION_LABELS: Record<EmotionType, Record<string, string>> = {
  [EmotionType.HAPPY]: { zh: '快乐', en: 'Happy' },
  [EmotionType.CALM]: { zh: '平静', en: 'Calm' },
  [EmotionType.SAD]: { zh: '孤独', en: 'Lonely' },
  [EmotionType.ENERGETIC]: { zh: '兴奋', en: 'Energetic' },
  [EmotionType.ROMANTIC]: { zh: '思念', en: 'Missing' },
  [EmotionType.MELANCHOLY]: { zh: '失眠', en: 'Insomnia' },
  [EmotionType.HOPEFUL]: { zh: '治愈', en: 'Healing' },
  [EmotionType.ANXIOUS]: { zh: '焦虑', en: 'Anxious' },
};

/**
 * 场景多语言标签映射
 */
export const SCENE_LABELS: Record<ScenePreset, Record<string, string>> = {
  [ScenePreset.COFFEE_SHOP]: { zh: '咖啡馆', en: 'Coffee Shop' },
  [ScenePreset.WORK_FOCUS]: { zh: '工作', en: 'Work' },
  [ScenePreset.SLEEP]: { zh: '深夜', en: 'Midnight' },
  [ScenePreset.WORKOUT]: { zh: '运动', en: 'Workout' },
  [ScenePreset.MEDITATION]: { zh: '独处', en: 'Alone' },
  [ScenePreset.PARTY]: { zh: '周末', en: 'Weekend' },
  [ScenePreset.STUDY]: { zh: '通勤', en: 'Commute' },
  [ScenePreset.RELAXATION]: { zh: '下雨', en: 'Rainy' },
  [ScenePreset.TRAVEL]: { zh: '旅行', en: 'Travel' },
};

/**
 * 情绪主题颜色配置
 * 存储 hex 颜色值，不依赖任何前端框架
 */
export const EMOTION_THEMES: Record<EmotionType, {
  primaryColor: string;
  secondaryColor: string;
  gradientDirection: string;
}> = {
  [EmotionType.HAPPY]: {
    primaryColor: '#FBBF24',
    secondaryColor: '#F97316',
    gradientDirection: '135deg',
  },
  [EmotionType.CALM]: {
    primaryColor: '#2563EB',
    secondaryColor: '#0891B2',
    gradientDirection: '135deg',
  },
  [EmotionType.SAD]: {
    primaryColor: '#7C3AED',
    secondaryColor: '#6D28D9',
    gradientDirection: '180deg',
  },
  [EmotionType.ENERGETIC]: {
    primaryColor: '#EF4444',
    secondaryColor: '#F97316',
    gradientDirection: '45deg',
  },
  [EmotionType.ROMANTIC]: {
    primaryColor: '#EC4899',
    secondaryColor: '#F43F5E',
    gradientDirection: '135deg',
  },
  [EmotionType.MELANCHOLY]: {
    primaryColor: '#4F46E5',
    secondaryColor: '#2563EB',
    gradientDirection: '180deg',
  },
  [EmotionType.HOPEFUL]: {
    primaryColor: '#10B981',
    secondaryColor: '#059669',
    gradientDirection: '135deg',
  },
  [EmotionType.ANXIOUS]: {
    primaryColor: '#EA580C',
    secondaryColor: '#DC2626',
    gradientDirection: '90deg',
  },
};

/**
 * 默认主题配置
 */
export const DEFAULT_THEME = {
  primaryColor: '#8B5CF6',
  secondaryColor: '#EC4899',
  gradientDirection: '135deg',
};

/**
 * 获取情绪标签
 */
export function getEmotionLabel(
  emotionType: EmotionType,
  locale: SupportedLocale = DEFAULT_LOCALE,
): string {
  return EMOTION_LABELS[emotionType]?.[locale] || emotionType;
}

/**
 * 获取场景标签
 */
export function getSceneLabel(
  scenePreset: ScenePreset,
  locale: SupportedLocale = DEFAULT_LOCALE,
): string {
  return SCENE_LABELS[scenePreset]?.[locale] || scenePreset;
}

/**
 * 获取情绪主题配置
 */
export function getEmotionTheme(emotionType: EmotionType | string) {
  return EMOTION_THEMES[emotionType as EmotionType] || DEFAULT_THEME;
}

/**
 * 验证是否为有效的情绪类型
 */
export function isValidEmotionType(value: string): value is EmotionType {
  return Object.values(EmotionType).includes(value as EmotionType);
}

/**
 * 验证是否为有效的场景预设
 */
export function isValidScenePreset(value: string): value is ScenePreset {
  return Object.values(ScenePreset).includes(value as ScenePreset);
}
