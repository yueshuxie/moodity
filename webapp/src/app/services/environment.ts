import { getCreationWeatherContext } from './weather';

type TimeOfDayCode = 'morning' | 'afternoon' | 'evening' | 'late_night' | string;
type WeatherCode = 'sunny' | 'rainy' | 'cloudy' | 'snowy' | string;
type NormalizedTimeOfDay = 'morning' | 'afternoon' | 'evening' | 'late_night';
type NormalizedWeather = 'sunny' | 'rainy' | 'cloudy' | 'snowy';
type WeekendConstraint = 'both' | 'weekday' | 'weekend';

interface CreationEnvironmentContext {
  weather: {
    code: 'sunny' | 'rainy' | 'cloudy' | 'snowy' | 'unknown';
    icon: string;
    label: string;
    description: string;
  };
  scene: {
    code: string;
    label: string;
    icon: string;
    mood: string;
    gradient: string;
    particleType: 'stars' | 'rain' | 'bubbles' | 'petals' | 'snow';
    tags: string[];
  };
  gradient: string;
  particleType: 'stars' | 'rain' | 'bubbles' | 'petals' | 'snow';
  combinedTags: string[];
  source: 'linked-reality' | 'mock-fallback';
}

const WEATHER_PRESETS: Record<string, CreationEnvironmentContext['weather']> = {
  sunny: {
    code: 'sunny',
    icon: '☀️',
    label: '晴天',
    description: '阳光明媚的一天',
  },
  rainy: {
    code: 'rainy',
    icon: '🌧️',
    label: '雨天',
    description: '细雨绵绵，适合放慢节奏',
  },
  cloudy: {
    code: 'cloudy',
    icon: '☁️',
    label: '阴天',
    description: '云层遮挡，氛围更安静',
  },
  snowy: {
    code: 'snowy',
    icon: '❄️',
    label: '雪天',
    description: '白色静谧，听起来更温柔',
  },
};

type SceneCandidateCode =
  | 'late-night'
  | 'commute'
  | 'weekend-morning'
  | 'rainy-home'
  | 'evening-work'
  | 'weekend-after'
  | 'weekend-party'
  | 'coffee'
  | 'healing';

interface SceneCandidate {
  code: SceneCandidateCode;
  label: string;
  icon: string;
  mood: string;
  gradient: string;
  particleType: CreationEnvironmentContext['particleType'];
  tags: string[];
}

interface SceneRule {
  code: SceneCandidateCode;
  timeOfDay: NormalizedTimeOfDay[];
  weather?: NormalizedWeather[];
  weekend?: WeekendConstraint;
}

const SCENE_LIBRARY: Record<SceneCandidateCode, SceneCandidate> = {
  'late-night': {
    code: 'late-night',
    label: '深夜失眠',
    icon: '🌙',
    mood: '适合听：治愈、平静、陪伴',
    gradient: 'from-indigo-950 via-purple-950 to-blue-950',
    particleType: 'stars',
    tags: ['失眠', '深夜', '静心'],
  },
  commute: {
    code: 'commute',
    label: '通勤时刻',
    icon: '🚇',
    mood: '适合听：清醒、平稳、专注',
    gradient: 'from-sky-700 via-blue-600 to-cyan-500',
    particleType: 'bubbles',
    tags: ['通勤', '早晨', '工作'],
  },
  'weekend-morning': {
    code: 'weekend-morning',
    label: '周末早晨',
    icon: '🌤️',
    mood: '适合听：轻松、清新、慢慢醒来',
    gradient: 'from-amber-600 via-orange-500 to-rose-400',
    particleType: 'petals',
    tags: ['周末', '早晨', '松弛'],
  },
  'rainy-home': {
    code: 'rainy-home',
    label: '雨天宅家',
    icon: '🏠',
    mood: '适合听：平静、思考、安静',
    gradient: 'from-slate-600 via-gray-500 to-blue-400',
    particleType: 'rain',
    tags: ['雨天', '独处', '放松'],
  },
  'evening-work': {
    code: 'evening-work',
    label: '下班时分',
    icon: '🌆',
    mood: '适合听：放松、舒缓、释放',
    gradient: 'from-orange-600 via-pink-500 to-purple-500',
    particleType: 'bubbles',
    tags: ['放松', '下班', '回家'],
  },
  'weekend-after': {
    code: 'weekend-after',
    label: '周末午后',
    icon: '☕',
    mood: '适合听：慵懒、休闲、温暖',
    gradient: 'from-amber-700 via-orange-600 to-yellow-500',
    particleType: 'petals',
    tags: ['周末', '休闲', '温暖'],
  },
  'weekend-party': {
    code: 'weekend-party',
    label: '节日欢庆',
    icon: '🎉',
    mood: '适合听：欢乐、放松、社交',
    gradient: 'from-rose-600 via-pink-500 to-fuchsia-500',
    particleType: 'bubbles',
    tags: ['欢乐', '周末', '释放'],
  },
  coffee: {
    code: 'coffee',
    label: '咖啡时光',
    icon: '☕',
    mood: '适合听：慢节奏、舒缓、日常',
    gradient: 'from-amber-700 via-orange-700 to-yellow-700',
    particleType: 'petals',
    tags: ['咖啡', '慵懒', '日常'],
  },
  healing: {
    code: 'healing',
    label: '治愈时刻',
    icon: '🌿',
    mood: '适合听：温柔、平静、慢下来',
    gradient: 'from-emerald-600 via-green-600 to-teal-600',
    particleType: 'petals',
    tags: ['治愈', '放松', '平静'],
  },
};

const SCENE_COMPATIBILITY_RULES: SceneRule[] = [
  {
    code: 'late-night',
    timeOfDay: ['late_night'],
  },
  {
    code: 'weekend-morning',
    timeOfDay: ['morning'],
    weekend: 'weekend',
  },
  {
    code: 'rainy-home',
    timeOfDay: ['afternoon'],
    weather: ['rainy'],
    weekend: 'both',
  },
  {
    code: 'weekend-party',
    timeOfDay: ['evening'],
    weekend: 'weekend',
    weather: ['sunny', 'cloudy'],
  },
  {
    code: 'weekend-after',
    timeOfDay: ['afternoon'],
    weekend: 'weekend',
    weather: ['sunny', 'cloudy'],
  },
  {
    code: 'evening-work',
    timeOfDay: ['evening'],
    weekend: 'weekday',
    weather: ['sunny', 'cloudy', 'rainy'],
  },
  {
    code: 'healing',
    timeOfDay: ['evening', 'afternoon'],
    weather: ['snowy', 'cloudy', 'rainy'],
    weekend: 'both',
  },
  {
    code: 'coffee',
    timeOfDay: ['afternoon'],
    weekend: 'weekday',
    weather: ['sunny', 'cloudy'],
  },
  {
    code: 'commute',
    timeOfDay: ['morning'],
    weather: ['sunny', 'cloudy', 'rainy'],
    weekend: 'weekday',
  },
];

function isWeekend(today: Date): boolean {
  const weekDay = today.getDay();
  return weekDay === 0 || weekDay === 6;
}

function normalizeTimeOfDayCode(value?: string): NormalizedTimeOfDay {
  if (!value) {
    const hour = new Date().getHours();
    if (hour >= 22 || hour <= 4) {
      return 'late_night';
    }
    if (hour >= 5 && hour < 12) {
      return 'morning';
    }
    if (hour >= 12 && hour < 16) {
      return 'afternoon';
    }
    return 'evening';
  }

  const normalized = value.toLowerCase().trim();
  if (normalized.startsWith('morning') || normalized === '早晨' || normalized === '晨') {
    return 'morning';
  }
  if (normalized.startsWith('afternoon') || normalized.includes('下午')) {
    return 'afternoon';
  }
  if (normalized.startsWith('evening') || normalized.includes('晚上') || normalized.includes('傍晚')) {
    return 'evening';
  }
  if (normalized.includes('night') || normalized.includes('深夜') || normalized.includes('凌晨')) {
    return 'late_night';
  }

  return 'afternoon';
}

function normalizeWeatherCode(value?: string): NormalizedWeather {
  if (!value) {
    return 'cloudy';
  }

  const normalized = value.toLowerCase().trim();
  if (normalized === '晴天' || normalized.includes('sunny') || normalized.includes('晴')) {
    return 'sunny';
  }
  if (normalized === '雨天' || normalized.includes('rain') || normalized.includes('雨')) {
    return 'rainy';
  }
  if (normalized === '雪天' || normalized.includes('snow') || normalized.includes('雪')) {
    return 'snowy';
  }
  if (normalized === '阴天' || normalized.includes('cloud') || normalized.includes('阴')) {
    return 'cloudy';
  }

  return 'cloudy';
}

function canUseByWeekend(isWeekend: boolean, ruleWeekend: WeekendConstraint = 'both'): boolean {
  if (ruleWeekend === 'both') return true;
  if (ruleWeekend === 'weekend') return isWeekend;
  return !isWeekend;
}

function resolveLinkedSceneCode(
  weatherCode: NormalizedWeather,
  timeOfDay: NormalizedTimeOfDay,
  now: Date,
): SceneCandidate {
  const isWeekendNow = isWeekend(now);
  const isLateNight = timeOfDay === 'late_night';

  // Hard constraints: time-of-day must always be consistent.
  if (isLateNight) {
    return SCENE_LIBRARY['late-night'];
  }

  for (const rule of SCENE_COMPATIBILITY_RULES) {
    if (!rule.timeOfDay.includes(timeOfDay)) {
      continue;
    }

    if (rule.weather && !rule.weather.includes(weatherCode)) {
      continue;
    }

    if (!canUseByWeekend(isWeekendNow, rule.weekend)) {
      continue;
    }

    return SCENE_LIBRARY[rule.code];
  }

  // Safety fallback should remain consistent with local time and weekend state.
  if (timeOfDay === 'morning') {
    return isWeekendNow
      ? SCENE_LIBRARY['weekend-morning']
      : SCENE_LIBRARY['commute'];
  }

  if (timeOfDay === 'afternoon') {
    if (weatherCode === 'rainy') {
      return SCENE_LIBRARY['rainy-home'];
    }
    return isWeekendNow
      ? SCENE_LIBRARY['weekend-after']
      : SCENE_LIBRARY['coffee'];
  }

  if (timeOfDay === 'evening') {
    return isWeekendNow
      ? SCENE_LIBRARY['weekend-party']
      : SCENE_LIBRARY['evening-work'];
  }

  return SCENE_LIBRARY['healing'];
}

export function buildEnvironmentContext(params?: {
  weatherCode?: WeatherCode;
  weatherLabel?: string;
  timeOfDayCode?: TimeOfDayCode;
  timeOfDayLabel?: string;
  now?: Date;
  source?: CreationEnvironmentContext['source'];
}): CreationEnvironmentContext {
  const now = params?.now ?? new Date();

  const weatherCode = normalizeWeatherCode(
    params?.weatherCode || params?.weatherLabel,
  );
  const resolvedWeather = WEATHER_PRESETS[weatherCode] ?? {
    code: 'unknown',
    icon: '🌤️',
    label: '当前天气',
    description: '环境气象略有波动',
  };

  const timeOfDay = normalizeTimeOfDayCode(
    params?.timeOfDayCode || params?.timeOfDayLabel,
  );
  const resolvedScene = resolveLinkedSceneCode(weatherCode, timeOfDay, now);
  const combinedTags = [...resolvedScene.tags, resolvedWeather.label];

  return {
    weather: resolvedWeather,
    scene: resolvedScene,
    gradient: resolvedScene.gradient,
    particleType: resolvedScene.particleType,
    combinedTags,
    source: params?.source || 'mock-fallback',
  };
}

export async function getLinkedCreateEnvironmentContext(): Promise<CreationEnvironmentContext> {
  const defaultNow = new Date();

  try {
    const weatherContext = await getCreationWeatherContext();

    if (weatherContext) {
      return buildEnvironmentContext({
        weatherCode: weatherContext.weather,
        timeOfDayCode: weatherContext.timeOfDay,
        now: defaultNow,
        source: 'linked-reality',
      });
    }
  } catch {
    // ignore, fallback below
  }

  return buildEnvironmentContext({
    now: defaultNow,
    weatherCode: 'cloudy',
    source: 'mock-fallback',
  });
}

export function getFallbackEnvironmentContext(): CreationEnvironmentContext {
  return buildEnvironmentContext({
    now: new Date(),
    weatherCode: 'cloudy',
    source: 'mock-fallback',
  });
}
