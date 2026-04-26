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
  ANGRY = 'angry',
  CONFIDENT = 'confident',
  PASSIONATE = 'passionate',
  HEARTBROKEN = 'heartbroken',
  RELIEVED = 'relieved',
  NOSTALGIC = 'nostalgic',
  SWEET = 'sweet',
  DARK = 'dark',
  BROKEN = 'broken',
}

/**
 * 场景预设枚举
 */
export enum ScenePreset {
  SELF_LISTENING = 'self_listening',
  SOCIAL_POST = 'social_post',
  SEND_TO_SOMEONE = 'send_to_someone',
  SHORT_VIDEO = 'short_video',
  LIVE_VOICEOVER = 'live_voiceover',
  CAFE_RESTAURANT = 'cafe_restaurant',
  STORE_BGM = 'store_bgm',
  FITNESS_RUNNING = 'fitness_running',
  BAR_DJ = 'bar_dj',
  BRAND_EVENT = 'brand_event',
  STREET_SQUARE = 'street_square',
}

export const LEGACY_SCENE_PRESET_ALIASES: Record<string, ScenePreset> = {
  coffee_shop: ScenePreset.CAFE_RESTAURANT,
  work_focus: ScenePreset.SELF_LISTENING,
  sleep: ScenePreset.SELF_LISTENING,
  workout: ScenePreset.FITNESS_RUNNING,
  meditation: ScenePreset.SELF_LISTENING,
  party: ScenePreset.BAR_DJ,
  study: ScenePreset.SELF_LISTENING,
  relaxation: ScenePreset.SELF_LISTENING,
  travel: ScenePreset.SHORT_VIDEO,
  '自己听听': ScenePreset.SELF_LISTENING,
  '个人聆听': ScenePreset.SELF_LISTENING,
  '发朋友圈': ScenePreset.SOCIAL_POST,
  '社交动态': ScenePreset.SOCIAL_POST,
  '发给某个人': ScenePreset.SEND_TO_SOMEONE,
  '送给某个人': ScenePreset.SEND_TO_SOMEONE,
  '短视频配乐': ScenePreset.SHORT_VIDEO,
  '短视频': ScenePreset.SHORT_VIDEO,
  '直播/口播垫乐': ScenePreset.LIVE_VOICEOVER,
  '直播口播垫乐': ScenePreset.LIVE_VOICEOVER,
  '直播': ScenePreset.LIVE_VOICEOVER,
  '口播': ScenePreset.LIVE_VOICEOVER,
  '咖啡厅/餐厅': ScenePreset.CAFE_RESTAURANT,
  '咖啡厅餐厅': ScenePreset.CAFE_RESTAURANT,
  '咖啡馆': ScenePreset.CAFE_RESTAURANT,
  '餐厅': ScenePreset.CAFE_RESTAURANT,
  '店铺/商场背景': ScenePreset.STORE_BGM,
  '店铺商场背景': ScenePreset.STORE_BGM,
  '商家背景音乐': ScenePreset.STORE_BGM,
  '店铺背景音乐': ScenePreset.STORE_BGM,
  '商场背景音乐': ScenePreset.STORE_BGM,
  '健身跑步': ScenePreset.FITNESS_RUNNING,
  '运动/健身': ScenePreset.FITNESS_RUNNING,
  '健身': ScenePreset.FITNESS_RUNNING,
  '跑步': ScenePreset.FITNESS_RUNNING,
  '派对/DJ/现场': ScenePreset.BAR_DJ,
  '派对DJ现场': ScenePreset.BAR_DJ,
  '派对': ScenePreset.BAR_DJ,
  DJ: ScenePreset.BAR_DJ,
  dj: ScenePreset.BAR_DJ,
  '现场': ScenePreset.BAR_DJ,
  '酒吧': ScenePreset.BAR_DJ,
  '品牌/活动宣传': ScenePreset.BRAND_EVENT,
  '品牌活动宣传': ScenePreset.BRAND_EVENT,
  '品牌宣传': ScenePreset.BRAND_EVENT,
  '活动宣传': ScenePreset.BRAND_EVENT,
  '街头/广场': ScenePreset.STREET_SQUARE,
  '街头广场': ScenePreset.STREET_SQUARE,
  '街头': ScenePreset.STREET_SQUARE,
  '广场': ScenePreset.STREET_SQUARE,
  '工作': ScenePreset.SELF_LISTENING,
  '深夜': ScenePreset.SELF_LISTENING,
  '冥想': ScenePreset.SELF_LISTENING,
  '静心': ScenePreset.SELF_LISTENING,
  '学习': ScenePreset.SELF_LISTENING,
  '放松': ScenePreset.SELF_LISTENING,
  '旅行': ScenePreset.SHORT_VIDEO,
};

export const DEPRECATED_SCENE_PRESET_CODES = [
  'coffee_shop',
  'work_focus',
  'sleep',
  'workout',
  'meditation',
  'party',
  'study',
  'relaxation',
  'travel',
] as const;

export function normalizeScenePresetCode(value?: string | null): ScenePreset | undefined {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  const normalized = trimmed.toLowerCase().replace(/[\s-]+/g, '_');

  if (isValidScenePreset(normalized)) {
    return normalized;
  }

  return LEGACY_SCENE_PRESET_ALIASES[normalized] || LEGACY_SCENE_PRESET_ALIASES[trimmed];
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
  [EmotionType.ANGRY]: { zh: '愤怒', en: 'Angry' },
  [EmotionType.CONFIDENT]: { zh: '自信', en: 'Confident' },
  [EmotionType.PASSIONATE]: { zh: '热血', en: 'Passionate' },
  [EmotionType.HEARTBROKEN]: { zh: '伤心', en: 'Heartbroken' },
  [EmotionType.RELIEVED]: { zh: '释然', en: 'Relieved' },
  [EmotionType.NOSTALGIC]: { zh: '怀旧', en: 'Nostalgic' },
  [EmotionType.SWEET]: { zh: '甜蜜', en: 'Sweet' },
  [EmotionType.DARK]: { zh: '暗黑', en: 'Dark' },
  [EmotionType.BROKEN]: { zh: '破碎感', en: 'Broken' },
};

/**
 * 场景多语言标签映射
 */
export const SCENE_LABELS: Record<ScenePreset, Record<string, string>> = {
  [ScenePreset.SELF_LISTENING]: { zh: '自己听听', en: 'Personal Listening' },
  [ScenePreset.SOCIAL_POST]: { zh: '发朋友圈', en: 'Social Post' },
  [ScenePreset.SEND_TO_SOMEONE]: { zh: '发给某个人', en: 'Send to Someone' },
  [ScenePreset.SHORT_VIDEO]: { zh: '短视频配乐', en: 'Short Video' },
  [ScenePreset.LIVE_VOICEOVER]: { zh: '直播/口播垫乐', en: 'Live/Voice-over Bed' },
  [ScenePreset.CAFE_RESTAURANT]: { zh: '咖啡厅/餐厅', en: 'Cafe/Restaurant' },
  [ScenePreset.STORE_BGM]: { zh: '店铺/商场背景', en: 'Store/Mall BGM' },
  [ScenePreset.FITNESS_RUNNING]: { zh: '运动/健身', en: 'Sports/Fitness' },
  [ScenePreset.BAR_DJ]: { zh: '派对/DJ/现场', en: 'Party/DJ/Live' },
  [ScenePreset.BRAND_EVENT]: { zh: '品牌/活动宣传', en: 'Brand/Event Promo' },
  [ScenePreset.STREET_SQUARE]: { zh: '街头/广场', en: 'Street/Square' },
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
  [EmotionType.ANGRY]: {
    primaryColor: '#B91C1C',
    secondaryColor: '#7F1D1D',
    gradientDirection: '45deg',
  },
  [EmotionType.CONFIDENT]: {
    primaryColor: '#F59E0B',
    secondaryColor: '#2563EB',
    gradientDirection: '135deg',
  },
  [EmotionType.PASSIONATE]: {
    primaryColor: '#DC2626',
    secondaryColor: '#F97316',
    gradientDirection: '45deg',
  },
  [EmotionType.HEARTBROKEN]: {
    primaryColor: '#BE123C',
    secondaryColor: '#475569',
    gradientDirection: '180deg',
  },
  [EmotionType.RELIEVED]: {
    primaryColor: '#14B8A6',
    secondaryColor: '#22C55E',
    gradientDirection: '135deg',
  },
  [EmotionType.NOSTALGIC]: {
    primaryColor: '#B45309',
    secondaryColor: '#7C2D12',
    gradientDirection: '135deg',
  },
  [EmotionType.SWEET]: {
    primaryColor: '#F472B6',
    secondaryColor: '#FB7185',
    gradientDirection: '135deg',
  },
  [EmotionType.DARK]: {
    primaryColor: '#111827',
    secondaryColor: '#581C87',
    gradientDirection: '180deg',
  },
  [EmotionType.BROKEN]: {
    primaryColor: '#334155',
    secondaryColor: '#7C3AED',
    gradientDirection: '180deg',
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
