/**
 * Config Adaptation Layer
 * Uses a high-fidelity frontend theme manifest keyed by backend themeId.
 * Hex colors remain only as fallback when no manifest theme is available.
 */

import {
  EmotionPreset,
  ScenePreset,
  StylePreset,
  InstrumentPreset,
  TempoPreset,
  ThemeConfig,
  MoodScene,
  Music,
} from '../services/api';
import { CopyrightDisplayStatus } from '../services/copyrightStatus';
import {
  getMoodSceneVisualOverride,
  getVisualThemeByEmotionCode,
  getVisualThemeByThemeId,
} from './theme-manifest';

// Hex to Tailwind color mapping (simplified, extend as needed)
const HEX_TO_TAILWIND: Record<string, string> = {
  '#4F46E5': 'indigo-600',
  '#7C3AED': 'purple-600',
  '#EAB308': 'yellow-500',
  '#3B82F6': 'blue-500',
  '#EF4444': 'red-500',
  '#DB2777': 'pink-600',
  '#22C55E': 'green-500',
  '#EA580C': 'orange-600',
  '#6B7280': 'gray-600',
  '#94A3B8': 'slate-400',
  '#6366F1': 'indigo-500',
  '#0EA5E9': 'sky-500',
  '#8B5CF6': 'violet-500',
  '#EC4899': 'pink-500',
  '#14B8A6': 'teal-500',
  '#F59E0B': 'amber-500',
  '#10B981': 'emerald-500',
  '#A855F7': 'purple-500',
  '#64748B': 'slate-500',
  '#71717A': 'zinc-500',
};

const FALLBACK_GRADIENT_STOPS: Record<string, string> = {
  'from-indigo-900 via-purple-900 to-blue-900': '#312e81, #581c87, #1e3a8a',
  'from-pink-900 via-rose-900 to-red-900': '#831843, #881337, #7f1d1d',
  'from-amber-900 via-orange-900 to-yellow-900': '#78350f, #7c2d12, #713f12',
  'from-teal-900 via-cyan-900 to-blue-900': '#134e4a, #164e63, #1e3a8a',
  'from-violet-900 via-purple-900 to-fuchsia-900': '#4c1d95, #581c87, #701a75',
  'from-slate-900 via-gray-900 to-zinc-900': '#0f172a, #111827, #18181b',
  'from-emerald-900 via-green-900 to-teal-900': '#064e3b, #14532d, #134e4a',
  'from-red-900 via-pink-900 to-rose-900': '#7f1d1d, #831843, #881337',
  'from-slate-700 via-gray-700 to-blue-700': '#334155, #374151, #1d4ed8',
  'from-orange-400 via-yellow-400 to-amber-400': '#fb923c, #facc15, #fbbf24',
  'from-teal-600 via-cyan-600 to-blue-600': '#0d9488, #0891b2, #2563eb',
  'from-gray-600 via-slate-600 to-zinc-600': '#4b5563, #475569, #52525b',
  'from-pink-600 via-rose-600 to-red-600': '#db2777, #e11d48, #dc2626',
  'from-amber-700 via-orange-700 to-yellow-700': '#b45309, #c2410c, #a16207',
  'from-pink-800 via-purple-800 to-fuchsia-800': '#9d174d, #6b21a8, #86198f',
  'from-emerald-600 via-green-600 to-teal-600': '#059669, #16a34a, #0d9488',
  'from-red-600 via-orange-600 to-yellow-600': '#dc2626, #ea580c, #ca8a04',
  'from-yellow-400 via-orange-400 to-pink-400': '#facc15, #fb923c, #f472b6',
  'from-orange-900 via-red-900 to-amber-900': '#7c2d12, #7f1d1d, #78350f',
  'from-gray-700 via-gray-600 to-gray-500': '#374151, #4b5563, #6b7280',
  'from-gray-600 via-slate-500 to-zinc-500': '#4b5563, #64748b, #71717a',
  'from-zinc-900 via-zinc-800 to-zinc-700': '#111827, #1f2937, #334155',
  'from-zinc-800 via-zinc-700 to-zinc-600': '#27272a, #3f3f46, #52525b',
};

export const NEUTRAL_MUSIC_GRADIENT_CLASS = 'from-gray-600 via-slate-500 to-zinc-500';
const FALLBACK_GRADIENT_DEFAULT_CLASS = NEUTRAL_MUSIC_GRADIENT_CLASS;

function normalizeMusicVisibility(
  visibility?: string | null,
): 'private' | 'shared' | 'public' {
  const normalized = (visibility || '').trim().toLowerCase();
  if (normalized === 'shared') return 'shared';
  if (normalized === 'public') return 'public';
  return 'private';
}

const DIRECTION_TO_CSS: Record<string, string> = {
  'to-br': 'to bottom right',
  'to-tr': 'to top right',
  'to-tl': 'to top left',
  'to-bl': 'to bottom left',
  'to-r': 'to right',
  'to-l': 'to left',
  'to-t': 'to top',
  'to-b': 'to bottom',
};

function isValidHexColor(value: string | undefined | null): boolean {
  if (!value || typeof value !== "string") {
    return false;
  }
  return /^#[0-9a-fA-F]{3}$/.test(value) || /^#[0-9a-fA-F]{6}$/.test(value);
}

function normalizeHexColor(value: string | undefined | null): string {
  if (!value || typeof value !== "string") {
    return "";
  }
  const normalized = value.trim().toLowerCase();
  return normalized.startsWith('#') ? normalized : `#${normalized}`;
}

const TAILWIND_TO_HEX: Record<string, string> = Object.fromEntries(
  Object.entries(HEX_TO_TAILWIND).map(([hex, tailwindClass]) => [
    tailwindClass,
    normalizeHexColor(hex),
  ]),
);

const EXTRA_TAILWIND_TO_HEX: Record<string, string> = {
  'emerald-700': '#047857',
  'lime-600': '#65a30d',
  'yellow-500': '#eab308',
  'slate-700': '#334155',
  'blue-700': '#1d4ed8',
  'stone-900': '#1c1917',
  'red-900': '#7f1d1d',
  'amber-700': '#b45309',
  'red-950': '#450a0a',
  'orange-900': '#7c2d12',
  'zinc-950': '#09090b',
  'slate-800': '#1e293b',
  'rose-500': '#f43f5e',
  'orange-400': '#fb923c',
  'amber-800': '#92400e',
  'orange-700': '#c2410c',
  'yellow-700': '#a16207',
  'lime-500': '#84cc16',
  'fuchsia-800': '#86198f',
  'rose-700': '#be123c',
  'blue-800': '#1e40af',
  'indigo-700': '#4338ca',
  'violet-700': '#6d28d9',
  'cyan-700': '#0e7490',
  'red-700': '#b91c1c',
};

function resolveTailwindColorToHex(value: string): string | undefined {
  if (!value) {
    return undefined;
  }

  return TAILWIND_TO_HEX[value.toLowerCase()] || EXTRA_TAILWIND_TO_HEX[value.toLowerCase()];
}

function parseGradientStopsFromClass(gradientClass: string): string | undefined {
  const parts = gradientClass
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const from = parts.find((part) => part.startsWith("from-"));
  const via = parts.find((part) => part.startsWith("via-"));
  const to = parts.find((part) => part.startsWith("to-"));

  if (!from || !via || !to) {
    return undefined;
  }

  const fromColor = resolveTailwindColorToHex(from.substring(5));
  const viaColor = resolveTailwindColorToHex(via.substring(4));
  const toColor = resolveTailwindColorToHex(to.substring(3));

  if (!fromColor || !viaColor || !toColor) {
    return undefined;
  }

  return `${fromColor}, ${viaColor}, ${toColor}`;
}

/**
 * Convert gradient class and theme config to inline linear-gradient style.
 *
 * This is used as a safety fallback when utility classes are not available in
 * production CSS extraction or the theme config provides direct hex values.
 */
export function resolveMusicGradientStyle(music: MusicThemeInput): {
  backgroundImage?: string;
} {
  if (music.emotionColor) {
    const directStops =
      FALLBACK_GRADIENT_STOPS[music.emotionColor]
      || parseGradientStopsFromClass(music.emotionColor);

    if (directStops) {
      return {
        backgroundImage: `linear-gradient(to bottom right, ${directStops})`,
      };
    }
  }

  const moodSceneOverride = getMoodSceneVisualOverride(music.moodSceneId);
  if (moodSceneOverride) {
    const gradientClass = resolveMusicGradientClass({
      moodSceneId: music.moodSceneId,
      emotionType: music.emotionType,
      themeConfig: music.themeConfig,
      tags: music.tags,
      emotionColor: music.emotionColor,
    });
    const stopColors =
      FALLBACK_GRADIENT_STOPS[gradientClass]
      || parseGradientStopsFromClass(gradientClass)
      || FALLBACK_GRADIENT_STOPS[FALLBACK_GRADIENT_DEFAULT_CLASS];

    return {
      backgroundImage: `linear-gradient(to bottom right, ${stopColors})`,
    };
  }

  if (music.themeConfig) {
    const from = normalizeHexColor(music.themeConfig.primaryColor);
    if (isValidHexColor(from)) {
      const secondary = normalizeHexColor(music.themeConfig.secondaryColor || music.themeConfig.primaryColor);
      const to = from;
      const gradientDirection = music.themeConfig.gradientDirection;
      const direction =
        gradientDirection && gradientDirection.endsWith('deg')
          ? gradientDirection
          : DIRECTION_TO_CSS[gradientDirection] || 'to bottom right';
      const safeSecondary = isValidHexColor(secondary) ? secondary : from;
      return {
        backgroundImage: `linear-gradient(${direction}, ${from}, ${safeSecondary}, ${to})`,
      };
    }
  }

  const gradientClass = resolveMusicGradientClass({
    moodSceneId: music.moodSceneId,
    emotionType: music.emotionType,
    themeConfig: music.themeConfig,
    tags: music.tags,
    emotionColor: music.emotionColor,
  });
  const stopColors =
    FALLBACK_GRADIENT_STOPS[gradientClass]
    || parseGradientStopsFromClass(gradientClass)
    || FALLBACK_GRADIENT_STOPS[FALLBACK_GRADIENT_DEFAULT_CLASS];

  return {
    backgroundImage: `linear-gradient(to bottom right, ${stopColors})`,
  };
}

/**
 * Convert hex color to approximate Tailwind class
 * Falls back to inline style if no match
 */
export function hexToTailwindColor(hex: string): string {
  const normalized = normalizeHexColor(hex).toUpperCase();
  const mapped = HEX_TO_TAILWIND[normalized];
  if (mapped) {
    return mapped;
  }
  return 'gray-500';
}

/**
 * Build gradient class from theme config
 */
export function buildGradientClass(themeConfig: ThemeConfig): string {
  const primaryHex = normalizeHexColor(themeConfig.primaryColor);
  const secondaryHex = normalizeHexColor(themeConfig.secondaryColor || themeConfig.primaryColor);
  const primary = isValidHexColor(primaryHex) ? hexToTailwindColor(primaryHex) : 'gray-500';
  const secondary = isValidHexColor(secondaryHex) ? hexToTailwindColor(secondaryHex) : primary;

  // Return a simple gradient using the colors
  return `from-${primary} via-${secondary} to-${primary}`;
}

// ==================== Frontend Interfaces ====================

export interface FrontendEmotion {
  code: string;
  label: string;
  colorClass: string;
  themeConfig: ThemeConfig;
  icon?: string;
}

export interface FrontendScene {
  code: string;
  label: string;
  icon: string;
  emoji?: string;
}

export interface FrontendStyle {
  code: string;
  label: string;
  icon: string;
  emoji?: string;
}

export interface FrontendInstrument {
  code: string;
  label: string;
  icon: string;
  emoji?: string;
}

export interface FrontendTempo {
  code: string;
  label: string;
  icon: string;
  emoji?: string;
}

export interface FrontendMoodScene {
  code: string;
  name: string;
  emoji: string;
  gradientClass: string;
  cardGradientClass: string;
  description: string;
  defaults: {
    emotion: string;
    scene: string;
    style: string;
    instrument: string;
    tempo: string;
  };
}

export interface FrontendMusic {
  id: string;
  title: string;
  description?: string;
  generationPrompt?: string;
  tags: string[];
  author: string;          // author name (flat, for backward compat)
  authorId: string;        // author.id (flat)
  authorAvatar?: string;   // author.avatar (flat)
  createdAt: string;
  duration: number;
  resonanceCount: number;
  isCertified: boolean;
  hasCopyright?: boolean;
  isResonated: boolean;
  isFavorited: boolean;
  emotionColor: string;
  visibility: 'private' | 'shared' | 'public';
  shareLink?: string;
  shareToken?: string;
  audioUrl?: string;
  coverUrl?: string;
  // New fields from backend
  lyrics?: string;
  emotionType?: string;
  emotionLabel?: string;
  scenePreset?: string;
  sceneLabel?: string;
  style?: string;
  moodSceneId?: string;
  favoriteCount?: number;
  playCount?: number;
  certificateId?: string;
  publishedAt?: string;
  themeConfig?: ThemeConfig;
  copyrightStatus?: CopyrightDisplayStatus;
  claimantAddress?: string;
  publishAddress?: string;
  claimTxHash?: string;
}

export type MusicParticleType = "stars" | "rain" | "bubbles" | "petals" | "snow";

const MUSIC_PARTICLE_BY_EMOTION: Record<string, MusicParticleType> = {
  happy: "bubbles",
  calm: "rain",
  sad: "stars",
  energetic: "bubbles",
  romantic: "petals",
  melancholy: "stars",
  hopeful: "bubbles",
  anxious: "rain",
  angry: "stars",
  confident: "bubbles",
  passionate: "bubbles",
  heartbroken: "rain",
  relieved: "bubbles",
  nostalgic: "petals",
  sweet: "petals",
  dark: "stars",
  broken: "stars",
};

type MusicEmotionCode =
  | "happy"
  | "calm"
  | "sad"
  | "energetic"
  | "romantic"
  | "melancholy"
  | "hopeful"
  | "anxious"
  | "angry"
  | "confident"
  | "passionate"
  | "heartbroken"
  | "relieved"
  | "nostalgic"
  | "sweet"
  | "dark"
  | "broken";

const EMOTION_CODE_ALIASES: Record<string, MusicEmotionCode> = {
  hopeful: "hopeful",
  positive: "happy",
  uplifting: "hopeful",
  cheerful: "happy",
  upbeat: "energetic",
  energetic: "energetic",
  pop: "energetic",
  happy: "happy",
  calm: "calm",
  relaxed: "calm",
  tranquil: "calm",
  sad: "sad",
  melancholy: "melancholy",
  lonely: "sad",
  lonelys: "sad",
  anxious: "anxious",
  worried: "anxious",
  angry: "angry",
  rage: "angry",
  confident: "confident",
  bold: "confident",
  passionate: "passionate",
  heroic: "passionate",
  heartbroken: "heartbroken",
  heartbreak: "heartbroken",
  relieved: "relieved",
  nostalgic: "nostalgic",
  sweet: "sweet",
  dark: "dark",
  broken: "broken",
  romantic: "romantic",
  love: "romantic",
  soothing: "calm",
};

const EMOTION_KEYWORDS = [
  "happy",
  "hopeful",
  "sad",
  "calm",
  "energetic",
  "romantic",
  "melancholy",
  "anxious",
  "angry",
  "confident",
  "passionate",
  "heartbroken",
  "relieved",
  "nostalgic",
  "sweet",
  "dark",
  "broken",
];

function splitMusicTags(tags: string[] | string | null | undefined): string[] {
  const normalizedTags =
    Array.isArray(tags)
      ? tags
      : typeof tags === "string"
        ? [tags]
        : [];

  return Array.from(
    new Set(
      normalizedTags.flatMap((tag) =>
        tag
          .split(/[,，;|/]/)
          .map((part) => part.trim())
          .filter(Boolean),
      ),
    ),
  );
}

function normalizeEmotionCodeFromCandidate(candidate: string): string | undefined {
  const lowered = candidate.trim().toLowerCase();
  if (!lowered) {
    return undefined;
  }

  if (EMOTION_KEYWORDS.includes(lowered)) {
    return lowered;
  }

  return EMOTION_CODE_ALIASES[lowered];
}

function resolveEmotionCodeFromSources(
  emotionType?: string | null,
  tags: string[] = [],
): string | undefined {
  const candidates = [
    emotionType,
    ...tags,
  ].flatMap((value) =>
    (value || "")
      .split(/[,，;|/]/)
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean),
  );

  const seen = new Set<string>();
  for (const candidate of candidates) {
    if (seen.has(candidate)) {
      continue;
    }
    seen.add(candidate);

    const normalized = normalizeEmotionCodeFromCandidate(candidate);
    if (normalized) {
      return normalized;
    }
  }

  return undefined;
}

const MUSIC_PARTICLE_BY_TAG: Array<[string, MusicParticleType]> = [
  ["失眠", "stars"],
  ["孤独", "stars"],
  ["雨天", "rain"],
  ["平静", "rain"],
  ["快乐", "bubbles"],
  ["兴奋", "bubbles"],
  ["思念", "petals"],
  ["伤感", "petals"],
];

function isMusicParticleType(type: string | undefined | null): type is MusicParticleType {
  return type === "stars" || type === "rain" || type === "bubbles" || type === "petals" || type === "snow";
}

export function resolveMusicParticleType(
  music: Pick<FrontendMusic, "themeConfig" | "emotionType" | "tags">
): MusicParticleType {
  const configuredParticle = music.themeConfig?.particleType;
  if (configuredParticle && isMusicParticleType(configuredParticle) && configuredParticle !== "default") {
    return configuredParticle;
  }

  const normalizedEmotionType = resolveEmotionCodeFromSources(
    music.emotionType,
    music.tags || [],
  );
  if (normalizedEmotionType && MUSIC_PARTICLE_BY_EMOTION[normalizedEmotionType]) {
    return MUSIC_PARTICLE_BY_EMOTION[normalizedEmotionType];
  }

  const tags = music.tags || [];
  for (const [tag, particleType] of MUSIC_PARTICLE_BY_TAG) {
    if (tags.includes(tag)) {
      return particleType;
    }
  }

  return "bubbles";
}

// ==================== Adapter Functions ====================

export function adaptEmotionPreset(preset: EmotionPreset): FrontendEmotion {
  const theme =
    getVisualThemeByThemeId(preset.themeConfig?.themeId) ||
    getVisualThemeByEmotionCode(preset.code);

  return {
    code: preset.code,
    label: preset.label,
    colorClass: theme?.colorClass || (
      preset.themeConfig
        ? `bg-${hexToTailwindColor(preset.themeConfig.primaryColor)}`
        : 'bg-gray-500'
    ),
    themeConfig: preset.themeConfig || {
      themeId: `emotion-${preset.code}`,
      themeVersion: 1,
      primaryColor: '#6B7280',
      secondaryColor: '#9CA3AF',
      gradientDirection: 'to-br' as const,
      particleType: 'default',
    },
    icon: preset.icon,
  };
}

export function adaptScenePreset(preset: ScenePreset): FrontendScene {
  return {
    code: preset.code,
    label: preset.label,
    icon: preset.emoji || preset.icon || '📍',
    emoji: preset.emoji,
  };
}

export function adaptStylePreset(preset: StylePreset): FrontendStyle {
  return {
    code: preset.code,
    label: preset.label,
    icon: preset.emoji || preset.icon || '🎵',
    emoji: preset.emoji,
  };
}

export function adaptInstrumentPreset(preset: InstrumentPreset): FrontendInstrument {
  return {
    code: preset.code,
    label: preset.label,
    icon: preset.emoji || preset.icon || '🎵',
    emoji: preset.emoji,
  };
}

export function adaptTempoPreset(preset: TempoPreset): FrontendTempo {
  return {
    code: preset.code,
    label: preset.label,
    icon: preset.emoji || preset.icon || '🎵',
    emoji: preset.emoji,
  };
}

export function adaptMoodScene(scene: MoodScene, emotions: EmotionPreset[]): FrontendMoodScene {
  const emotionCode = scene.defaults.emotion || scene.defaults.emotionType || '';
  const sceneCode = scene.defaults.scene || scene.defaults.scenePreset || '';
  const instrumentCode = scene.defaults.instrument || scene.defaults.instruments?.[0] || '';
  const emotion = emotions.find(e => e.code === emotionCode);
  const themeConfig = emotion?.themeConfig;
  const moodSceneOverride = getMoodSceneVisualOverride(scene.code);
  const theme =
    getVisualThemeByThemeId(themeConfig?.themeId) ||
    getVisualThemeByEmotionCode(emotionCode);

  return {
    code: scene.code,
    name: scene.name,
    emoji: scene.emoji,
    gradientClass: moodSceneOverride?.gradientClass || theme?.gradientClass || (
      themeConfig
        ? buildGradientClass(themeConfig)
        : 'from-zinc-900 via-zinc-800 to-zinc-700'
    ),
    cardGradientClass: moodSceneOverride?.cardGradientClass || theme?.cardGradientClass || (
      themeConfig
        ? buildGradientClass({ ...themeConfig, gradientDirection: 'to-br' as const })
        : 'from-zinc-800 via-zinc-700 to-zinc-600'
    ),
    description: scene.description,
    defaults: {
      emotion: emotionCode,
      scene: sceneCode,
      style: scene.defaults.style,
      instrument: instrumentCode,
      tempo: scene.defaults.tempo,
    },
  };
}

export interface MusicThemeInput {
  moodSceneId?: string | null;
  emotionType?: string | null;
  themeConfig?: ThemeConfig;
  tags?: string[] | string;
  emotionColor?: string | null;
}

export function resolveMusicGradientClass(music: MusicThemeInput): string {
  const moodSceneOverride = getMoodSceneVisualOverride(music.moodSceneId);
  if (moodSceneOverride?.playerGradientClass) {
    return moodSceneOverride.playerGradientClass;
  }
  if (moodSceneOverride?.gradientClass) {
    return moodSceneOverride.gradientClass;
  }

  const normalizedEmotion = resolveEmotionCodeFromSources(
    music.emotionType,
    splitMusicTags(music.tags || []),
  );
  const theme =
    getVisualThemeByThemeId(music.themeConfig?.themeId) ||
    getVisualThemeByEmotionCode(normalizedEmotion);

  if (theme?.playerGradientClass) {
    return theme.playerGradientClass;
  }
  if (theme?.gradientClass) {
    return theme.gradientClass;
  }

  if (music.themeConfig) {
    return buildGradientClass(music.themeConfig);
  }

  return NEUTRAL_MUSIC_GRADIENT_CLASS;
}

export function adaptMusic(music: Music): FrontendMusic {
  const normalizedTags = splitMusicTags(music.tags || []);
  return {
    id: music.id,
    title: music.title,
    description: music.description,
    generationPrompt: music.generationPrompt,
    tags: normalizedTags,
    // Flatten nested author for backward compatibility
    author: music.author?.name || '',
    authorId: music.author?.id || '',
    authorAvatar: music.author?.avatar,
    createdAt: music.createdAt,
    duration: music.duration,
    resonanceCount: music.resonanceCount,
    isCertified: music.isCertified,
    hasCopyright: music.isCertified,
    isResonated: music.isResonated,
    isFavorited: music.isFavorited,
    emotionColor: resolveMusicGradientClass(music),
    visibility: normalizeMusicVisibility(music.visibility),
    shareLink: music.shareUrl || music.shareLink,
    shareToken: music.shareToken,
    audioUrl: music.audioUrl,
    coverUrl: undefined,
    // New fields
    lyrics: music.lyrics,
    emotionType: music.emotionType,
    emotionLabel: music.emotionLabel,
    scenePreset: music.scenePreset,
    sceneLabel: music.sceneLabel,
    style: music.style,
    moodSceneId: music.moodSceneId,
    favoriteCount: music.favoriteCount,
    playCount: music.playCount,
    certificateId: music.certificateId,
    publishedAt: music.publishedAt,
    themeConfig: music.themeConfig,
    copyrightStatus: music.isCertified ? 'anchored' : 'unclaimed',
  };
}

// ==================== Fallback Presets (Layer 2) ====================

// Import fallback data from mockData - using dynamic import to avoid circular deps
let fallbackData: any = null;

async function getFallbackData() {
  if (!fallbackData) {
    const mod = await import('../data/mockData');
    fallbackData = {
      emotions: mod.presetEmotions.map((e: any) => ({
        code: e.label,
        label: e.label,
        icon: undefined,
        themeConfig: {
          primaryColor: '#6B7280',
          secondaryColor: '#9CA3AF',
          gradientDirection: 'to-br' as const,
          particleType: 'default',
        },
      })),
      scenes: mod.presetScenarios.map((s: any) => ({
        code: s.code || s.label,
        label: s.label,
        icon: s.icon,
        emoji: s.icon,
      })),
      styles: mod.presetMusicStyles.map((s: any) => ({
        code: s.label,
        label: s.label,
        icon: s.icon,
        emoji: s.icon,
      })),
      instruments: mod.presetInstruments.map((i: any) => ({
        code: i.label,
        label: i.label,
        icon: i.icon,
        emoji: i.icon,
      })),
      tempos: mod.presetTempos.map((t: any) => ({
        code: t.label,
        label: t.label,
        icon: t.icon,
        emoji: t.icon,
      })),
      moodScenes: mod.presetMoodScenes.map((m: any) => ({
        code: m.id,
        name: m.name,
        emoji: m.emoji,
        description: m.description,
        defaults: {
          emotion: m.defaults.emotion,
          scene: m.defaults.scenario,
          style: m.defaults.style,
          instrument: m.defaults.instrument,
          tempo: m.defaults.tempo,
        },
      })),
    };
  }
  return fallbackData;
}

export const fallbackPresets = {
  emotions: [] as any[],
  scenes: [] as any[],
  styles: [] as any[],
  instruments: [] as any[],
  tempos: [] as any[],
  moodScenes: [] as any[],
  _load: getFallbackData,
};
