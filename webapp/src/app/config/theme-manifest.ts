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
  'emotion-angry': {
    themeId: 'emotion-angry',
    emotionCode: 'angry',
    colorClass: 'bg-gradient-to-br from-red-800 via-red-950 to-stone-950',
    gradientClass: 'from-red-800 via-red-950 to-stone-950',
    cardGradientClass: 'from-red-800 via-red-950 to-stone-950',
    playerGradientClass: 'from-red-800 via-red-950 to-stone-950',
  },
  'emotion-confident': {
    themeId: 'emotion-confident',
    emotionCode: 'confident',
    colorClass: 'bg-gradient-to-br from-amber-500 via-orange-500 to-blue-600',
    gradientClass: 'from-amber-500 via-orange-500 to-blue-600',
    cardGradientClass: 'from-amber-500 via-orange-500 to-blue-600',
    playerGradientClass: 'from-amber-500 via-orange-500 to-blue-600',
  },
  'emotion-passionate': {
    themeId: 'emotion-passionate',
    emotionCode: 'passionate',
    colorClass: 'bg-gradient-to-br from-red-600 via-orange-500 to-amber-400',
    gradientClass: 'from-red-600 via-orange-500 to-amber-400',
    cardGradientClass: 'from-red-600 via-orange-500 to-amber-400',
    playerGradientClass: 'from-red-600 via-orange-500 to-amber-400',
  },
  'emotion-heartbroken': {
    themeId: 'emotion-heartbroken',
    emotionCode: 'heartbroken',
    colorClass: 'bg-gradient-to-br from-rose-800 via-slate-700 to-zinc-900',
    gradientClass: 'from-rose-800 via-slate-700 to-zinc-900',
    cardGradientClass: 'from-rose-800 via-slate-700 to-zinc-900',
    playerGradientClass: 'from-rose-800 via-slate-700 to-zinc-900',
  },
  'emotion-relieved': {
    themeId: 'emotion-relieved',
    emotionCode: 'relieved',
    colorClass: 'bg-gradient-to-br from-teal-500 via-emerald-500 to-lime-500',
    gradientClass: 'from-teal-500 via-emerald-500 to-lime-500',
    cardGradientClass: 'from-teal-500 via-emerald-500 to-lime-500',
    playerGradientClass: 'from-teal-500 via-emerald-500 to-lime-500',
  },
  'emotion-nostalgic': {
    themeId: 'emotion-nostalgic',
    emotionCode: 'nostalgic',
    colorClass: 'bg-gradient-to-br from-amber-700 via-orange-800 to-stone-800',
    gradientClass: 'from-amber-700 via-orange-800 to-stone-800',
    cardGradientClass: 'from-amber-700 via-orange-800 to-stone-800',
    playerGradientClass: 'from-amber-700 via-orange-800 to-stone-800',
  },
  'emotion-sweet': {
    themeId: 'emotion-sweet',
    emotionCode: 'sweet',
    colorClass: 'bg-gradient-to-br from-pink-400 via-rose-400 to-orange-300',
    gradientClass: 'from-pink-400 via-rose-400 to-orange-300',
    cardGradientClass: 'from-pink-400 via-rose-400 to-orange-300',
    playerGradientClass: 'from-pink-400 via-rose-400 to-orange-300',
  },
  'emotion-dark': {
    themeId: 'emotion-dark',
    emotionCode: 'dark',
    colorClass: 'bg-gradient-to-br from-zinc-950 via-slate-900 to-purple-950',
    gradientClass: 'from-zinc-950 via-slate-900 to-purple-950',
    cardGradientClass: 'from-zinc-950 via-slate-900 to-purple-950',
    playerGradientClass: 'from-zinc-950 via-slate-900 to-purple-950',
  },
  'emotion-broken': {
    themeId: 'emotion-broken',
    emotionCode: 'broken',
    colorClass: 'bg-gradient-to-br from-slate-700 via-violet-800 to-zinc-900',
    gradientClass: 'from-slate-700 via-violet-800 to-zinc-900',
    cardGradientClass: 'from-slate-700 via-violet-800 to-zinc-900',
    playerGradientClass: 'from-slate-700 via-violet-800 to-zinc-900',
  },
};

export const MOOD_SCENE_VISUAL_OVERRIDES: Record<string, MoodSceneVisualOverride> = {
  'breakup-letting-go': {
    code: 'breakup-letting-go',
    gradientClass: 'from-rose-900 via-slate-800 to-violet-900',
    cardGradientClass: 'from-rose-900 via-slate-800 to-violet-900',
  },
  'social-mood-post': {
    code: 'social-mood-post',
    gradientClass: 'from-sky-600 via-cyan-500 to-emerald-500',
    cardGradientClass: 'from-sky-600 via-cyan-500 to-emerald-500',
  },
  'send-to-someone': {
    code: 'send-to-someone',
    gradientClass: 'from-rose-700 via-pink-600 to-fuchsia-600',
    cardGradientClass: 'from-rose-700 via-pink-600 to-fuchsia-600',
  },
  'short-video-hook': {
    code: 'short-video-hook',
    gradientClass: 'from-violet-700 via-fuchsia-600 to-orange-500',
    cardGradientClass: 'from-violet-700 via-fuchsia-600 to-orange-500',
  },
  'global-football-carnival': {
    code: 'global-football-carnival',
    gradientClass: 'from-emerald-700 via-lime-600 to-yellow-500',
    cardGradientClass: 'from-emerald-700 via-lime-600 to-yellow-500',
  },
  'antiwar-peace-anthem': {
    code: 'antiwar-peace-anthem',
    gradientClass: 'from-stone-900 via-red-900 to-amber-700',
    cardGradientClass: 'from-stone-900 via-red-900 to-amber-700',
  },
  'anger-outburst-shout': {
    code: 'anger-outburst-shout',
    gradientClass: 'from-red-950 via-orange-900 to-zinc-950',
    cardGradientClass: 'from-red-950 via-orange-900 to-zinc-950',
  },
  'urban-anxiety-release': {
    code: 'urban-anxiety-release',
    gradientClass: 'from-zinc-950 via-slate-800 to-orange-900',
    cardGradientClass: 'from-zinc-950 via-slate-800 to-orange-900',
  },
  'sing-my-love-to-you': {
    code: 'sing-my-love-to-you',
    gradientClass: 'from-pink-600 via-rose-500 to-orange-400',
    cardGradientClass: 'from-pink-600 via-rose-500 to-orange-400',
  },
  'chinese-style-passion-love': {
    code: 'chinese-style-passion-love',
    gradientClass: 'from-red-900 via-amber-700 to-stone-900',
    cardGradientClass: 'from-red-900 via-amber-700 to-stone-900',
  },
  'live-voiceover-bed': {
    code: 'live-voiceover-bed',
    gradientClass: 'from-slate-700 via-cyan-700 to-blue-700',
    cardGradientClass: 'from-slate-700 via-cyan-700 to-blue-700',
  },
  'cafe-restaurant-bgm': {
    code: 'cafe-restaurant-bgm',
    gradientClass: 'from-amber-800 via-orange-700 to-yellow-700',
    cardGradientClass: 'from-amber-800 via-orange-700 to-yellow-700',
  },
  'store-bgm': {
    code: 'store-bgm',
    gradientClass: 'from-lime-600 via-emerald-600 to-teal-600',
    cardGradientClass: 'from-lime-600 via-emerald-600 to-teal-600',
  },
  'fitness-running': {
    code: 'fitness-running',
    gradientClass: 'from-red-700 via-orange-600 to-yellow-500',
    cardGradientClass: 'from-red-700 via-orange-600 to-yellow-500',
  },
  'square-dance-together': {
    code: 'square-dance-together',
    gradientClass: 'from-orange-600 via-amber-500 to-lime-500',
    cardGradientClass: 'from-orange-600 via-amber-500 to-lime-500',
  },
  'dj-live-party': {
    code: 'dj-live-party',
    gradientClass: 'from-fuchsia-800 via-rose-700 to-orange-600',
    cardGradientClass: 'from-fuchsia-800 via-rose-700 to-orange-600',
  },
  'brand-event-promo': {
    code: 'brand-event-promo',
    gradientClass: 'from-blue-800 via-indigo-700 to-violet-700',
    cardGradientClass: 'from-blue-800 via-indigo-700 to-violet-700',
  },
  'personal-listening': {
    code: 'personal-listening',
    gradientClass: 'from-slate-800 via-blue-800 to-indigo-800',
    cardGradientClass: 'from-slate-800 via-blue-800 to-indigo-800',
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
