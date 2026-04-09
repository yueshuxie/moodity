import { EmotionType, ScenePreset } from './emotion.constants';
import { SupportedLocale } from './locale.constants';

export interface MoodSceneSeed {
  code: string;
  enabled?: boolean;
  displayOrder: number;
  emoji?: string;
  names: Record<SupportedLocale, string>;
  descriptions: Record<SupportedLocale, string>;
  defaults: {
    emotionType?: EmotionType;
    scenePreset?: ScenePreset;
    style?: string;
    instruments?: string[];
    tempo?: string;
    duration?: number;
    weather?: string;
    timeOfDay?: string;
    activity?: string;
    location?: string;
    lyricLanguage?: 'zh' | 'en';
  };
  musicParams?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export const MOOD_SCENE_MANIFEST_SCOPE = 'mood_scenes';

export const DEFAULT_MOOD_SCENE_MANIFEST = {
  scope: MOOD_SCENE_MANIFEST_SCOPE,
  version: '1.1.0',
  minAppVersion: '1.0.0',
  lastUpdated: '2026-03-28T00:00:00.000Z',
};

export const DEFAULT_MOOD_SCENE_SEEDS: MoodSceneSeed[] = [
  {
    code: 'midnight-insomnia',
    displayOrder: 1,
    emoji: '🌙',
    names: { zh: '深夜失眠', en: 'Midnight Insomnia' },
    descriptions: {
      zh: '寂静深夜，思绪万千',
      en: 'Restless thoughts in a quiet midnight moment.',
    },
    defaults: {
      emotionType: EmotionType.MELANCHOLY,
      scenePreset: ScenePreset.SLEEP,
      style: 'ambient',
      instruments: ['piano'],
      tempo: 'slow',
      duration: 30,
      weather: 'cloudy',
      timeOfDay: 'late_night',
      activity: 'trying_to_sleep',
      location: 'bedroom',
      lyricLanguage: 'zh',
    },
    musicParams: {
      bpm: 68,
      key: 'D',
      mode: 'minor',
      moodWeight: 0.94,
      complexity: 2,
      energy: 0.18,
    },
    metadata: {
      gradient: 'from-indigo-900 via-purple-900 to-blue-900',
      cardGradient: 'from-indigo-500 via-purple-500 to-blue-500',
    },
  },
  {
    code: 'rainy-melancholy',
    displayOrder: 2,
    emoji: '🌧️',
    names: { zh: '雨天忧郁', en: 'Rainy Melancholy' },
    descriptions: {
      zh: '雨滴敲窗，心事绵绵',
      en: 'Raindrops on the window and a lingering heavy heart.',
    },
    defaults: {
      emotionType: EmotionType.SAD,
      scenePreset: ScenePreset.RELAXATION,
      style: 'ambient',
      instruments: ['violin'],
      tempo: 'slow',
      duration: 30,
      weather: 'rainy',
      timeOfDay: 'afternoon',
      activity: 'watching_rain',
      location: 'window_side',
      lyricLanguage: 'zh',
    },
    musicParams: {
      bpm: 70,
      key: 'F',
      mode: 'minor',
      moodWeight: 0.9,
      complexity: 2,
      energy: 0.22,
    },
    metadata: {
      gradient: 'from-slate-700 via-gray-700 to-blue-700',
      cardGradient: 'from-slate-500 via-gray-500 to-blue-500',
    },
  },
  {
    code: 'morning-energy',
    displayOrder: 3,
    emoji: '☀️',
    names: { zh: '元气早晨', en: 'Morning Energy' },
    descriptions: {
      zh: '阳光明媚，充满活力',
      en: 'A bright and lively morning full of momentum.',
    },
    defaults: {
      emotionType: EmotionType.HAPPY,
      scenePreset: ScenePreset.PARTY,
      style: 'pop',
      instruments: ['guitar'],
      tempo: 'fast',
      duration: 30,
      weather: 'sunny',
      timeOfDay: 'morning',
      activity: 'starting_day',
      location: 'home',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 124,
      key: 'G',
      mode: 'major',
      moodWeight: 0.86,
      complexity: 3,
      energy: 0.82,
    },
    metadata: {
      gradient: 'from-orange-400 via-yellow-400 to-amber-400',
      cardGradient: 'from-orange-500 via-yellow-500 to-amber-500',
    },
  },
  {
    code: 'commute-calm',
    displayOrder: 4,
    emoji: '🚇',
    names: { zh: '通勤时光', en: 'Commute Calm' },
    descriptions: {
      zh: '路上的独处时刻',
      en: 'A private little pocket of calm on the way.',
    },
    defaults: {
      emotionType: EmotionType.CALM,
      scenePreset: ScenePreset.STUDY,
      style: 'electronic',
      instruments: ['synth'],
      tempo: 'medium',
      duration: 30,
      weather: 'cloudy',
      timeOfDay: 'morning',
      activity: 'commuting',
      location: 'subway',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 102,
      key: 'C',
      mode: 'major',
      moodWeight: 0.7,
      complexity: 2,
      energy: 0.46,
    },
    metadata: {
      gradient: 'from-teal-600 via-cyan-600 to-blue-600',
      cardGradient: 'from-teal-500 via-cyan-500 to-blue-500',
    },
  },
  {
    code: 'work-focus',
    displayOrder: 5,
    emoji: '💼',
    names: { zh: '工作专注', en: 'Work Focus' },
    descriptions: {
      zh: '沉浸工作，高效专注',
      en: 'A steady and focused state for productive work.',
    },
    defaults: {
      emotionType: EmotionType.CALM,
      scenePreset: ScenePreset.WORK_FOCUS,
      style: 'classical',
      instruments: ['piano'],
      tempo: 'medium',
      duration: 30,
      weather: 'cloudy',
      timeOfDay: 'afternoon',
      activity: 'working',
      location: 'desk',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 96,
      key: 'C',
      mode: 'major',
      moodWeight: 0.66,
      complexity: 2,
      energy: 0.4,
    },
    metadata: {
      gradient: 'from-gray-600 via-slate-600 to-zinc-600',
      cardGradient: 'from-gray-500 via-slate-500 to-zinc-500',
    },
  },
  {
    code: 'weekend-party',
    displayOrder: 6,
    emoji: '🎉',
    names: { zh: '周末狂欢', en: 'Weekend Party' },
    descriptions: {
      zh: '释放压力，尽情欢乐',
      en: 'A bright and energetic preset for carefree weekend fun.',
    },
    defaults: {
      emotionType: EmotionType.ENERGETIC,
      scenePreset: ScenePreset.PARTY,
      style: 'electronic',
      instruments: ['synth'],
      tempo: 'fast',
      duration: 30,
      weather: 'sunny',
      timeOfDay: 'evening',
      activity: 'hanging_out',
      location: 'downtown',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 128,
      key: 'A',
      mode: 'major',
      moodWeight: 0.9,
      complexity: 3,
      energy: 0.9,
    },
    metadata: {
      gradient: 'from-pink-600 via-rose-600 to-red-600',
      cardGradient: 'from-pink-500 via-rose-500 to-red-500',
    },
  },
  {
    code: 'cafe-relax',
    displayOrder: 7,
    emoji: '☕',
    names: { zh: '咖啡时光', en: 'Cafe Relax' },
    descriptions: {
      zh: '慵懒午后，浅尝咖啡',
      en: 'A laid-back cafe preset for a slow afternoon.',
    },
    defaults: {
      emotionType: EmotionType.CALM,
      scenePreset: ScenePreset.COFFEE_SHOP,
      style: 'jazz',
      instruments: ['saxophone'],
      tempo: 'slow',
      duration: 30,
      weather: 'sunny',
      timeOfDay: 'afternoon',
      activity: 'drinking_coffee',
      location: 'coffee_shop',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 82,
      key: 'Bb',
      mode: 'major',
      moodWeight: 0.74,
      complexity: 3,
      energy: 0.34,
    },
    metadata: {
      gradient: 'from-amber-700 via-orange-700 to-yellow-700',
      cardGradient: 'from-amber-600 via-orange-600 to-yellow-600',
    },
  },
  {
    code: 'missing-someone',
    displayOrder: 8,
    emoji: '💭',
    names: { zh: '思念时刻', en: 'Missing Someone' },
    descriptions: {
      zh: '想念一个人的心情',
      en: 'A tender preset for thinking of someone you miss.',
    },
    defaults: {
      emotionType: EmotionType.ROMANTIC,
      scenePreset: ScenePreset.MEDITATION,
      style: 'folk',
      instruments: ['guitar'],
      tempo: 'slow',
      duration: 30,
      weather: 'cloudy',
      timeOfDay: 'evening',
      activity: 'being_alone',
      location: 'room',
      lyricLanguage: 'zh',
    },
    musicParams: {
      bpm: 74,
      key: 'E',
      mode: 'minor',
      moodWeight: 0.84,
      complexity: 2,
      energy: 0.24,
    },
    metadata: {
      gradient: 'from-pink-800 via-purple-800 to-fuchsia-800',
      cardGradient: 'from-pink-600 via-purple-600 to-fuchsia-600',
    },
  },
  {
    code: 'healing-moment',
    displayOrder: 9,
    emoji: '🌿',
    names: { zh: '治愈时刻', en: 'Healing Moment' },
    descriptions: {
      zh: '静心疗愈，温暖治愈',
      en: 'A warm restorative preset for inner calm and healing.',
    },
    defaults: {
      emotionType: EmotionType.HOPEFUL,
      scenePreset: ScenePreset.MEDITATION,
      style: 'ambient',
      instruments: ['flute'],
      tempo: 'slow',
      duration: 30,
      weather: 'sunny',
      timeOfDay: 'evening',
      activity: 'resting',
      location: 'home',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 72,
      key: 'C',
      mode: 'major',
      moodWeight: 0.82,
      complexity: 2,
      energy: 0.22,
    },
    metadata: {
      gradient: 'from-emerald-600 via-green-600 to-teal-600',
      cardGradient: 'from-emerald-500 via-green-500 to-teal-500',
    },
  },
  {
    code: 'workout-energy',
    displayOrder: 10,
    emoji: '🏃',
    names: { zh: '运动能量', en: 'Workout Energy' },
    descriptions: {
      zh: '汗水挥洒，活力四射',
      en: 'A high-energy preset built for movement and momentum.',
    },
    defaults: {
      emotionType: EmotionType.ENERGETIC,
      scenePreset: ScenePreset.WORKOUT,
      style: 'electronic',
      instruments: ['drums'],
      tempo: 'fast',
      duration: 30,
      weather: 'sunny',
      timeOfDay: 'morning',
      activity: 'workout',
      location: 'gym',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 136,
      key: 'E',
      mode: 'major',
      moodWeight: 0.88,
      complexity: 3,
      energy: 0.95,
    },
    metadata: {
      gradient: 'from-red-600 via-orange-600 to-yellow-600',
      cardGradient: 'from-red-500 via-orange-500 to-yellow-500',
    },
  },
];
