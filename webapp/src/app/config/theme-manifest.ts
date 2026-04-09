export interface VisualTheme {
  themeId: string;
  emotionCode?: string;
  colorClass: string;
  gradientClass: string;
  cardGradientClass: string;
  playerGradientClass: string;
}

export interface MoodSceneVisualOverride {
  code: string;
  gradientClass: string;
  cardGradientClass: string;
  playerGradientClass?: string;
}

export const VISUAL_THEME_MANIFEST: Record<string, VisualTheme> = {
  'emotion-happy': {
    themeId: 'emotion-happy',
    emotionCode: 'happy',
    colorClass: 'bg-gradient-to-br from-yellow-400 via-orange-400 to-pink-400',
    gradientClass: 'from-yellow-400 via-orange-400 to-pink-400',
    cardGradientClass: 'from-yellow-400 via-orange-400 to-pink-400',
    playerGradientClass: 'from-yellow-400 via-orange-400 to-pink-400',
  },
  'emotion-calm': {
    themeId: 'emotion-calm',
    emotionCode: 'calm',
    colorClass: 'bg-gradient-to-br from-teal-600 via-cyan-600 to-blue-600',
    gradientClass: 'from-teal-600 via-cyan-600 to-blue-600',
    cardGradientClass: 'from-teal-600 via-cyan-600 to-blue-600',
    playerGradientClass: 'from-teal-600 via-cyan-600 to-blue-600',
  },
  'emotion-sad': {
    themeId: 'emotion-sad',
    emotionCode: 'sad',
    colorClass: 'bg-gradient-to-br from-slate-700 via-gray-700 to-blue-700',
    gradientClass: 'from-slate-700 via-gray-700 to-blue-700',
    cardGradientClass: 'from-slate-700 via-gray-700 to-blue-700',
    playerGradientClass: 'from-slate-700 via-gray-700 to-blue-700',
  },
  'emotion-energetic': {
    themeId: 'emotion-energetic',
    emotionCode: 'energetic',
    colorClass: 'bg-gradient-to-br from-red-600 via-orange-600 to-yellow-600',
    gradientClass: 'from-red-600 via-orange-600 to-yellow-600',
    cardGradientClass: 'from-red-600 via-orange-600 to-yellow-600',
    playerGradientClass: 'from-red-600 via-orange-600 to-yellow-600',
  },
  'emotion-romantic': {
    themeId: 'emotion-romantic',
    emotionCode: 'romantic',
    colorClass: 'bg-gradient-to-br from-pink-800 via-purple-800 to-fuchsia-800',
    gradientClass: 'from-pink-800 via-purple-800 to-fuchsia-800',
    cardGradientClass: 'from-pink-800 via-purple-800 to-fuchsia-800',
    playerGradientClass: 'from-pink-800 via-purple-800 to-fuchsia-800',
  },
  'emotion-melancholy': {
    themeId: 'emotion-melancholy',
    emotionCode: 'melancholy',
    colorClass: 'bg-gradient-to-br from-indigo-900 via-purple-900 to-blue-900',
    gradientClass: 'from-indigo-900 via-purple-900 to-blue-900',
    cardGradientClass: 'from-indigo-900 via-purple-900 to-blue-900',
    playerGradientClass: 'from-indigo-900 via-purple-900 to-blue-900',
  },
  'emotion-hopeful': {
    themeId: 'emotion-hopeful',
    emotionCode: 'hopeful',
    colorClass: 'bg-gradient-to-br from-emerald-600 via-green-600 to-teal-600',
    gradientClass: 'from-emerald-600 via-green-600 to-teal-600',
    cardGradientClass: 'from-emerald-600 via-green-600 to-teal-600',
    playerGradientClass: 'from-emerald-600 via-green-600 to-teal-600',
  },
  'emotion-anxious': {
    themeId: 'emotion-anxious',
    emotionCode: 'anxious',
    colorClass: 'bg-gradient-to-br from-orange-900 via-red-900 to-amber-900',
    gradientClass: 'from-orange-900 via-red-900 to-amber-900',
    cardGradientClass: 'from-orange-900 via-red-900 to-amber-900',
    playerGradientClass: 'from-orange-900 via-red-900 to-amber-900',
  },
};

export const MOOD_SCENE_VISUAL_OVERRIDES: Record<string, MoodSceneVisualOverride> = {
  'midnight-insomnia': {
    code: 'midnight-insomnia',
    gradientClass: 'from-indigo-900 via-purple-900 to-blue-900',
    cardGradientClass: 'from-indigo-900 via-purple-900 to-blue-900',
  },
  'rainy-melancholy': {
    code: 'rainy-melancholy',
    gradientClass: 'from-slate-700 via-gray-700 to-blue-700',
    cardGradientClass: 'from-slate-700 via-gray-700 to-blue-700',
  },
  'morning-energy': {
    code: 'morning-energy',
    gradientClass: 'from-orange-400 via-yellow-400 to-amber-400',
    cardGradientClass: 'from-orange-400 via-yellow-400 to-amber-400',
  },
  'commute-calm': {
    code: 'commute-calm',
    gradientClass: 'from-teal-600 via-cyan-600 to-blue-600',
    cardGradientClass: 'from-teal-600 via-cyan-600 to-blue-600',
  },
  'work-focus': {
    code: 'work-focus',
    gradientClass: 'from-gray-600 via-slate-600 to-zinc-600',
    cardGradientClass: 'from-gray-600 via-slate-600 to-zinc-600',
  },
  'weekend-party': {
    code: 'weekend-party',
    gradientClass: 'from-pink-600 via-rose-600 to-red-600',
    cardGradientClass: 'from-pink-600 via-rose-600 to-red-600',
  },
  'cafe-relax': {
    code: 'cafe-relax',
    gradientClass: 'from-amber-700 via-orange-700 to-yellow-700',
    cardGradientClass: 'from-amber-700 via-orange-700 to-yellow-700',
  },
  'missing-someone': {
    code: 'missing-someone',
    gradientClass: 'from-pink-800 via-purple-800 to-fuchsia-800',
    cardGradientClass: 'from-pink-800 via-purple-800 to-fuchsia-800',
  },
  'healing-moment': {
    code: 'healing-moment',
    gradientClass: 'from-emerald-600 via-green-600 to-teal-600',
    cardGradientClass: 'from-emerald-600 via-green-600 to-teal-600',
  },
  'workout-energy': {
    code: 'workout-energy',
    gradientClass: 'from-red-600 via-orange-600 to-yellow-600',
    cardGradientClass: 'from-red-600 via-orange-600 to-yellow-600',
  },
};

export function getVisualThemeByThemeId(themeId?: string | null): VisualTheme | undefined {
  if (!themeId) {
    return undefined;
  }
  return VISUAL_THEME_MANIFEST[themeId];
}

export function getVisualThemeByEmotionCode(emotionCode?: string | null): VisualTheme | undefined {
  if (!emotionCode) {
    return undefined;
  }
  return Object.values(VISUAL_THEME_MANIFEST).find((theme) => theme.emotionCode === emotionCode);
}

export function getMoodSceneVisualOverride(code?: string | null): MoodSceneVisualOverride | undefined {
  if (!code) {
    return undefined;
  }
  return MOOD_SCENE_VISUAL_OVERRIDES[code];
}
