// 模拟天气数据
export type WeatherType = "sunny" | "rainy" | "cloudy" | "snowy" | "foggy" | "stormy";

export interface Weather {
  type: WeatherType;
  label: string;
  icon: string;
  description: string;
  emotionSuggestion: string;
  gradient: string;
  particleType: "stars" | "rain" | "bubbles" | "petals" | "snow";
}

// 模拟场景数据
export type SceneType = 
  | "late-night-insomnia" 
  | "early-morning-commute"
  | "weekend-morning"
  | "weekend-afternoon"
  | "rainy-day-home"
  | "workday-evening"
  | "holiday-celebration"
  | "lonely-night"
  | "peaceful-dawn";

export interface Scene {
  type: SceneType;
  label: string;
  icon: string;
  time: string;
  mood: string;
  tags: string[];
  gradient: string;
  particleType: "stars" | "rain" | "bubbles" | "petals" | "snow";
}

// 天气模拟数据库（随机选择）
export const mockWeatherData: Weather[] = [
  {
    type: "sunny",
    label: "☀️ 晴天",
    icon: "☀️",
    description: "阳光明媚的一天",
    emotionSuggestion: "活力、欢快、温暖",
    gradient: "from-amber-400 via-orange-300 to-yellow-200",
    particleType: "bubbles",
  },
  {
    type: "rainy",
    label: "🌧️ 雨天",
    icon: "🌧️",
    description: "淅淅沥沥的雨声",
    emotionSuggestion: "平静、思念、治愈",
    gradient: "from-slate-700 via-gray-600 to-blue-500",
    particleType: "rain",
  },
  {
    type: "cloudy",
    label: "☁️ 多云",
    icon: "☁️",
    description: "云层遮蔽的天空",
    emotionSuggestion: "沉思、放松、慵懒",
    gradient: "from-gray-400 via-slate-300 to-blue-200",
    particleType: "petals",
  },
  {
    type: "snowy",
    label: "❄️ 下雪",
    icon: "❄️",
    description: "纷纷扬扬的雪花",
    emotionSuggestion: "宁静、纯净、浪漫",
    gradient: "from-blue-100 via-cyan-50 to-white",
    particleType: "snow",
  },
  {
    type: "foggy",
    label: "🌫️ 雾天",
    icon: "🌫️",
    description: "朦胧迷雾弥漫",
    emotionSuggestion: "神秘、迷茫、深沉",
    gradient: "from-gray-500 via-slate-400 to-zinc-300",
    particleType: "petals",
  },
  {
    type: "stormy",
    label: "⛈️ 暴风雨",
    icon: "⛈️",
    description: "雷电交加的天气",
    emotionSuggestion: "激动、释放、宣泄",
    gradient: "from-slate-900 via-gray-800 to-zinc-700",
    particleType: "rain",
  },
];

// 场景模拟数据库（根据时间+日期智能匹配）
export const mockSceneData: Scene[] = [
  {
    type: "late-night-insomnia",
    label: "🌙 深夜失眠",
    icon: "🌙",
    time: "凌晨 02:30",
    mood: "适合听：治愈、平静、陪伴",
    tags: ["失眠", "孤独", "深夜"],
    gradient: "from-indigo-950 via-purple-950 to-blue-950",
    particleType: "stars",
  },
  {
    type: "early-morning-commute",
    label: "🚇 通勤早晨",
    icon: "🚇",
    time: "早上 07:45",
    mood: "适合听：振奋、活力、动力",
    tags: ["上班", "奋斗", "清晨"],
    gradient: "from-sky-700 via-blue-600 to-cyan-500",
    particleType: "bubbles",
  },
  {
    type: "weekend-morning",
    label: "🌤️ 周末早晨",
    icon: "🌤️",
    time: "上午 09:10",
    mood: "适合听：轻松、清新、慢慢醒来",
    tags: ["周末", "早晨", "松弛"],
    gradient: "from-amber-600 via-orange-500 to-rose-400",
    particleType: "petals",
  },
  {
    type: "weekend-afternoon",
    label: "☕ 周末午后",
    icon: "☕",
    time: "下午 15:20",
    mood: "适合听：慵懒、放松、温暖",
    tags: ["周末", "休闲", "咖啡"],
    gradient: "from-amber-700 via-orange-600 to-yellow-500",
    particleType: "petals",
  },
  {
    type: "rainy-day-home",
    label: "🏠 雨天宅家",
    icon: "🏠",
    time: "下午 16:40",
    mood: "适合听：平静、思考、安静",
    tags: ["雨天", "独处", "阅读"],
    gradient: "from-slate-600 via-gray-500 to-blue-400",
    particleType: "rain",
  },
  {
    type: "workday-evening",
    label: "🌆 下班时分",
    icon: "🌆",
    time: "傍晚 18:30",
    mood: "适合听：放松、释放、解压",
    tags: ["下班", "疲惫", "回家"],
    gradient: "from-orange-600 via-pink-500 to-purple-500",
    particleType: "bubbles",
  },
  {
    type: "holiday-celebration",
    label: "🎉 节日欢庆",
    icon: "🎉",
    time: "晚上 20:00",
    mood: "适合听：欢乐、兴奋、温馨",
    tags: ["节日", "快乐", "聚会"],
    gradient: "from-rose-600 via-pink-500 to-fuchsia-500",
    particleType: "bubbles",
  },
  {
    type: "lonely-night",
    label: "💔 孤单夜晚",
    icon: "💔",
    time: "晚上 22:15",
    mood: "适合听：伤感、思念、治愈",
    tags: ["孤单", "思念", "伤感"],
    gradient: "from-blue-900 via-indigo-800 to-purple-900",
    particleType: "petals",
  },
  {
    type: "peaceful-dawn",
    label: "🌅 宁静黎明",
    icon: "🌅",
    time: "清晨 05:30",
    mood: "适合听：希望、新生、平和",
    tags: ["黎明", "希望", "宁静"],
    gradient: "from-orange-300 via-pink-200 to-yellow-100",
    particleType: "bubbles",
  },
];

// 获取当前模拟天气（随机选择或基于时间）
export function getMockWeather(): Weather {
  // 这里可以根据时间或随机选择
  const hour = new Date().getHours();
  
  // 简单逻辑：根据时间段倾向选择不同天气
  if (hour >= 6 && hour < 12) {
    // 早晨倾向晴天
    return mockWeatherData.find(w => w.type === "sunny") || mockWeatherData[0];
  } else if (hour >= 18 && hour < 22) {
    // 傍晚可能多云
    return mockWeatherData.find(w => w.type === "cloudy") || mockWeatherData[2];
  } else if (hour >= 22 || hour < 6) {
    // 深夜可能雾天
    return mockWeatherData.find(w => w.type === "foggy") || mockWeatherData[4];
  }
  
  // 其他时间随机
  return mockWeatherData[Math.floor(Math.random() * mockWeatherData.length)];
}

// 获取当前模拟场景（基于时间和日期智能匹配）
export function getMockScene(): Scene {
  const now = new Date();
  const hour = now.getHours();
  const isWeekend = now.getDay() === 0 || now.getDay() === 6;
  
  // 深夜失眠（22:00-6:00）
  if (hour >= 22 || hour < 6) {
    if (hour >= 0 && hour < 4) {
      return mockSceneData.find(s => s.type === "late-night-insomnia") || mockSceneData[0];
    } else if (hour >= 4 && hour < 6) {
      return mockSceneData.find(s => s.type === "peaceful-dawn") || mockSceneData[7];
    } else {
      return mockSceneData.find(s => s.type === "lonely-night") || mockSceneData[6];
    }
  }
  
  // 工作日早晨（6:00-12:00）
  if (hour >= 6 && hour < 12 && !isWeekend) {
    return mockSceneData.find(s => s.type === "early-morning-commute") || mockSceneData[1];
  }
  
  // 周末早晨（6:00-12:00）
  if (hour >= 6 && hour < 12 && isWeekend) {
    return mockSceneData.find(s => s.type === "weekend-morning") || mockSceneData[2];
  }
  
  // 周末午后（14:00-17:00，周末）
  if (hour >= 14 && hour < 17 && isWeekend) {
    return mockSceneData.find(s => s.type === "weekend-afternoon") || mockSceneData[3];
  }
  
  // 下班时分（17:30-19:30，工作日）
  if (hour >= 17 && hour < 20 && !isWeekend) {
    return mockSceneData.find(s => s.type === "workday-evening") || mockSceneData[5];
  }
  
  // 节日欢庆（19:00-22:00，周末）
  if (hour >= 19 && hour < 22 && isWeekend) {
    return mockSceneData.find(s => s.type === "holiday-celebration") || mockSceneData[6];
  }
  
  // 默认：雨天宅家
  return mockSceneData.find(s => s.type === "rainy-day-home") || mockSceneData[4];
}

// 组合天气和场景，生成完整的环境信息
export interface EnvironmentContext {
  weather: Weather;
  scene: Scene;
  combinedLabel: string;
  combinedMood: string;
  combinedTags: string[];
  gradient: string;
  particleType: "stars" | "rain" | "bubbles" | "petals" | "snow";
}

export function getEnvironmentContext(): EnvironmentContext {
  const weather = getMockWeather();
  const scene = getMockScene();
  
  // 优先使用天气的粒子效果（更直观）
  const particleType = weather.type === "rainy" ? "rain" 
    : weather.type === "snowy" ? "snow"
    : scene.particleType;
  
  // 优先使用场景的渐变色（更贴合情绪）
  const gradient = scene.gradient;
  
  return {
    weather,
    scene,
    combinedLabel: `${weather.icon} ${scene.label}`,
    combinedMood: `${weather.emotionSuggestion} · ${scene.mood}`,
    combinedTags: [...scene.tags, weather.type],
    gradient,
    particleType,
  };
}
