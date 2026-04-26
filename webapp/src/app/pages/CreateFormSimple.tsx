import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowLeft, Mic, Sparkles, ChevronDown, ChevronRight, RefreshCw, Gift } from "lucide-react";
import {
  FrontendMusic,
  NEUTRAL_MUSIC_GRADIENT_CLASS,
} from "../config/adapters";
import { useConfig } from "../config/ConfigContext";
import { getVisualThemeByEmotionCode, getVisualThemeByThemeId } from "../config/theme-manifest";
import { Waveform } from "../components/Waveform";
import { useNavigate, useLocation } from "react-router";
import { usePlayer } from "../contexts/PlayerContext";
import { useAuth } from "../contexts/AuthContext";
import { useCredits } from "../contexts/CreditsContext";
import { useAtom } from "jotai";
import { showInsufficientCreditsAtom } from "../contexts/CreditsContext";
import { toast } from "sonner";
import { LoginRequiredDialog } from "../components/LoginRequiredDialog";
import {
  extractRequestedDurationSeconds,
  fetchRecentMyMusicForGenerationFallback,
  startMusicGeneration,
  waitForGeneratedMusic,
} from "../services/musicGeneration";
import {
  FORM_LIMITS,
  sanitizePromptInput,
  validateCreationPrompt,
} from "../services/formValidation";
import { clearCreationDraft, loadCreationDraft, saveCreationDraft } from "../services/creationDraft";
import {
  clearActiveGenerationSession,
  loadActiveGenerationSession,
  saveActiveGenerationSession,
} from "../services/generationSession";
import { CreationWeatherContext, getCreationWeatherContext } from "../services/weather";
const MAX_QUICK_MOOD_PROMPT_LENGTH = 21;
const DEFAULT_CREATE_PAGE_GRADIENT = "from-white via-white to-white";
const VOICE_OPTIONS = [
  { value: "auto", label: "随机声音" },
  { value: "male", label: "男声演唱" },
  { value: "female", label: "女生演唱" },
] as const;

type VoiceOption = (typeof VOICE_OPTIONS)[number]["value"];

function normalizeQuickMoodPrompt(text: string): string | null {
  const normalized = text.trim().replace(/\s+/g, "");
  if (!normalized) {
    return null;
  }

  if (normalized.length > MAX_QUICK_MOOD_PROMPT_LENGTH) {
    return null;
  }

  return normalized;
}

function resolveSuggestedPrompt(
  quickMoodPrompts: string[],
  weatherContext: CreationWeatherContext | null,
): string {
  return (
    quickMoodPrompts[0] ||
    buildQuickMoodPrompts(weatherContext)[0] ||
    "心事成群，压在胸口"
  );
}

function inferEnvironmentMoodSceneCandidates(context: CreationWeatherContext | null): string[] {
  const normalizedLocation = context?.location?.toLowerCase() || "";
  const isWeekend = [0, 6].includes(new Date().getDay());

  if (context?.timeOfDay === "late_night" || context?.timeOfDay === "night") {
    return ["personal-listening", "breakup-letting-go", "send-to-someone"];
  }

  if (context?.weather === "rainy") {
    return ["personal-listening", "breakup-letting-go", "send-to-someone"];
  }

  if (/(地铁|公交|通勤|subway|metro|station|train|city|北京|上海|广州|深圳)/i.test(normalizedLocation)) {
    return ["urban-anxiety-release", "personal-listening", "live-voiceover-bed"];
  }

  if (/(海|岛|beach|coast|ocean|湾|三亚|青岛|厦门)/i.test(normalizedLocation)) {
    return ["social-mood-post", "short-video-hook", "cafe-restaurant-bgm"];
  }

  if (/(学校|教室|自习室|图书馆|library|campus|school)/i.test(normalizedLocation)) {
    return ["fight-for-dream", "personal-listening", "social-mood-post"];
  }

  if (context?.timeOfDay === "morning") {
    if (isWeekend) {
      return context?.weather === "sunny"
        ? ["social-mood-post", "fitness-running", "brand-event-promo"]
        : ["personal-listening", "live-voiceover-bed", "cafe-restaurant-bgm"];
    }

    return context?.weather === "sunny"
      ? ["fight-for-dream", "fitness-running", "social-mood-post"]
      : ["fight-for-dream", "personal-listening", "live-voiceover-bed"];
  }

  if (context?.timeOfDay === "afternoon") {
    return isWeekend
      ? ["cafe-restaurant-bgm", "short-video-hook", "social-mood-post"]
      : ["fight-for-dream", "live-voiceover-bed", "brand-event-promo"];
  }

  if (context?.timeOfDay === "evening") {
    return isWeekend
      ? ["dj-live-party", "global-football-carnival", "social-mood-post"]
      : ["personal-listening", "send-to-someone", "live-voiceover-bed"];
  }

  return ["personal-listening", "social-mood-post", "sing-my-love-to-you"];
}

function buildQuickMoodPromptPool(context: CreationWeatherContext | null): string[] {
  const universalPrompts = [
    "心事成群，压在胸口",
    "明明很累，脑子却停不下来",
    "白天装没事，夜里全塌下来",
    "压太久了，只想找个出口",
    "喜欢藏不住，一眼就会露馅",
    "热闹散了，心才开始说真话",
    "有些话忍一天，还是想说",
    "今天只想把情绪唱明白",
    "只想关上门，谁也别见",
  ];

  const templatePromptMap = {
    "breakup-letting-go": [
      "分开很久了，心还是会回潮",
      "聊天记录删了，想念没删掉",
      "嘴上说没事，夜里全露馅",
    ],
    "social-mood-post": [
      "今天是真的开心，想立刻分享",
      "这点好运，够我高兴一整天",
      "想把这一刻发给全世界看",
    ],
    "send-to-someone": [
      "很久没见了，还是会想起你",
      "想把没说完的话偷偷发给你",
      "有些想念，白天根本藏不住",
    ],
    "short-video-hook": [
      "开场三秒，我就想把人点燃",
      "这一秒就要抓住所有目光",
      "镜头一亮，情绪也跟着炸开",
    ],
    "global-football-carnival": [
      "这一球进了，全场一起沸腾",
      "呐喊冲上天，整座城都在跳",
      "赢下这一夜，连空气都在燃",
    ],
    "antiwar-peace-anthem": [
      "别再让炮火吞掉普通人的家",
      "愤怒不该沉默，和平必须发声",
      "这一声不是口号，是拒绝战争",
    ],
    "anger-outburst-shout": [
      "我忍够了，这次真的想喊出来",
      "憋太久的火，今晚全都要炸开",
      "不服就别忍，把委屈狠狠干碎",
    ],
    "urban-anxiety-release": [
      "城市太吵了，我快听不见自己",
      "焦虑一层层压下来，喘不过气",
      "人潮推着走，我却越来越空",
    ],
    "sing-my-love-to-you": [
      "喜欢你这件事，快要藏不住了",
      "我想把心动认真唱给你听",
      "你一出现，整个人都失了拍",
    ],
    "chinese-style-passion-love": [
      "想把心意写进风月和山河",
      "月色很深，我的心意更真",
      "这一份喜欢，想用国风说给你",
    ],
    "fight-for-dream": [
      "咬牙再撑一下，就快到了",
      "今天不服输，只想拼到底",
      "把努力和不甘都唱出来",
    ],
    "live-voiceover-bed": [
      "想要一段干净耐听的背景气氛",
      "声音在前，情绪在后面慢慢铺开",
      "不抢人声，也要让气氛在线",
    ],
    "cafe-restaurant-bgm": [
      "午后咖啡香里，人也慢慢松开",
      "想要一首适合空间循环的暖歌",
      "店里坐满人，气氛要刚好温柔",
    ],
    "fitness-running": [
      "今天想狠狠干一场，把汗流透",
      "节奏一起来，身体就想往前冲",
      "想要一首能把心跳拉满的歌",
    ],
    "square-dance-together": [
      "大家一起动起来，越跳越开心",
      "节奏一响，整片广场都热起来",
      "想要一首上口又好跳的舞曲",
    ],
    "dj-live-party": [
      "今晚就要把舞池和低频点燃",
      "想让这一拍下去，全场都上头",
      "低频压上来，整个人都想开跳",
    ],
    "brand-event-promo": [
      "要一首一出来就撑住场面的歌",
      "这次宣传，需要更有记忆点的气势",
      "想做一首适合开场发布的音乐",
    ],
    "personal-listening": [
      "夜深了，只想一个人戴耳机听完",
      "情绪太满，只想先和自己待一会",
      "今晚不想说话，只想让音乐陪着",
    ],
  } as const;

  const weatherPromptMap: Record<string, string[]> = {
    sunny: [
      "太阳一晒，心也跟着亮起来",
      "好天气一来，人就想往外走",
      "这样的晴天，很适合重新来过",
    ],
    rainy: [
      "雨一落下来，旧情绪也醒了",
      "下雨天总会让想念变得更重",
      "雨声一响，心事也跟着返潮",
    ],
    cloudy: [
      "天有点灰，心也被压低了一格",
      "不晴不雨的时候，人最容易发闷",
      "灰蒙蒙一片，连呼吸都变慢了",
    ],
    snowy: [
      "雪落下来，世界安静得像暂停",
      "冷空气一重，心事也慢下来",
      "白茫茫一片，人也想靠近温柔",
    ],
    windy: [
      "风一阵阵吹，脑子也静不下来",
      "这风一来，压着的话更想说了",
      "风吹得人发烦，也吹松了情绪",
    ],
  };

  const timePromptMap: Record<string, string[]> = {
    morning: [
      "清晨刚亮，心里像有个新开场",
      "早上的光一照，人也想重启一次",
      "天刚亮，就觉得今天还有希望",
    ],
    afternoon: [
      "午后的风一慢，情绪也浮上来",
      "下午很长，心事也慢慢变清楚",
      "这样的午后，人容易开始发呆",
    ],
    evening: [
      "天快黑了，白天忍住的都上来了",
      "傍晚最容易想起舍不得的人",
      "晚霞快散了，心事却刚刚醒",
    ],
    night: [
      "夜一深，情绪反而更诚实",
      "夜里安静到能听见自己的心事",
      "很多白天不敢认的话，夜里都来了",
    ],
    late_night: [
      "凌晨太静了，一点难过都显得很大",
      "这个时间点，最容易和自己说实话",
      "所有喧闹都退下去了，只剩我还醒着",
    ],
  };

  const locationPrompts: string[] = [];
  const location = context?.location?.trim() || "";
  const normalizedLocation = location.toLowerCase();

  if (location && location.length <= 24) {
    locationPrompts.push(`人在${location}，心情也被它带着走`);
    locationPrompts.push(`到了${location}，很多话突然有了画面`);
  }

  if (/(北京|上海|广州|深圳|杭州|成都|重庆|城市|city|tokyo|seoul|new york|london|paris)/i.test(normalizedLocation)) {
    locationPrompts.push("城市一直没停，我也快被推着走散");
    locationPrompts.push("灯很多，心事却没地方放");
    locationPrompts.push("城市太吵了，我只想躲进耳机里");
  }

  if (/(海|岛|beach|coast|ocean|湾|三亚|青岛|厦门)/i.test(normalizedLocation)) {
    locationPrompts.push("靠近海的时候，难过都轻一点");
    locationPrompts.push("站在海边，很多事突然没那么重");
    locationPrompts.push("海风一吹，人也想重新出发");
  }

  if (/(咖啡|餐厅|cafe|coffee|restaurant)/i.test(normalizedLocation)) {
    locationPrompts.push("坐进这样的店里，人就想慢下来");
  }

  if (/(学校|教室|自习室|图书馆|library|campus|school)/i.test(normalizedLocation)) {
    locationPrompts.push("坐到书桌前，心里只剩不想输");
    locationPrompts.push("这一段日子，想靠自己拼出来");
  }

  if (/(健身房|gym|run|park|公园|操场|运动场)/i.test(normalizedLocation)) {
    locationPrompts.push("一到这里，身体就想狠狠干一场");
  }

  if (/(广场|社区|square)/i.test(normalizedLocation)) {
    locationPrompts.push("一到广场，身体就想跟着节奏动");
  }

  if (/(酒吧|夜店|club|bar)/i.test(normalizedLocation)) {
    locationPrompts.push("灯一暗，整个人就想往舞池里走");
  }

  if (/(球场|体育场|stadium|arena)/i.test(normalizedLocation)) {
    locationPrompts.push("一进球场，整个人都想跟着人群呐喊");
  }

  const pool = [
    ...universalPrompts,
    ...(weatherPromptMap[context?.weather || ""] || []),
    ...(timePromptMap[context?.timeOfDay || ""] || []),
    ...locationPrompts,
  ];

  const templateCodes = new Set<keyof typeof templatePromptMap>();
  const addTemplateCode = (code: string) => {
    if (code in templatePromptMap) {
      templateCodes.add(code as keyof typeof templatePromptMap);
    }
  };

  inferEnvironmentMoodSceneCandidates(context).forEach(addTemplateCode);

  if (context?.timeOfDay === "late_night" || context?.timeOfDay === "night") {
    addTemplateCode("personal-listening");
    addTemplateCode("breakup-letting-go");
    addTemplateCode("send-to-someone");
  }

  if (context?.weather === "rainy") {
    addTemplateCode("personal-listening");
    addTemplateCode("breakup-letting-go");
    addTemplateCode("send-to-someone");
  }

  if (context?.weather === "sunny") {
    addTemplateCode("social-mood-post");
    addTemplateCode("short-video-hook");
    addTemplateCode("sing-my-love-to-you");
  }

  if (/(地铁|公交|通勤|subway|metro|station|train|city|北京|上海|广州|深圳)/i.test(normalizedLocation)) {
    addTemplateCode("urban-anxiety-release");
    addTemplateCode("live-voiceover-bed");
  }

  if (/(海|岛|beach|coast|ocean|湾|三亚|青岛|厦门|sunny)/i.test(`${normalizedLocation} ${context?.weather || ""}`)) {
    addTemplateCode("social-mood-post");
    addTemplateCode("short-video-hook");
  }

  if (/(学校|教室|自习室|图书馆|library|campus|school)/i.test(normalizedLocation)) {
    addTemplateCode("fight-for-dream");
  }

  if (/(咖啡|餐厅|cafe|coffee|restaurant)/i.test(normalizedLocation)) {
    addTemplateCode("cafe-restaurant-bgm");
  }

  if (/(健身房|gym|run|park|公园|操场|运动场)/i.test(normalizedLocation)) {
    addTemplateCode("fitness-running");
    addTemplateCode("square-dance-together");
  }

  if (/(酒吧|夜店|club|bar)/i.test(normalizedLocation)) {
    addTemplateCode("dj-live-party");
  }

  if (/(球场|体育场|stadium|arena)/i.test(normalizedLocation)) {
    addTemplateCode("global-football-carnival");
  }

  if (templateCodes.size === 0) {
    addTemplateCode("personal-listening");
    addTemplateCode("social-mood-post");
    addTemplateCode("send-to-someone");
    addTemplateCode("urban-anxiety-release");
    addTemplateCode("fight-for-dream");
    addTemplateCode("sing-my-love-to-you");
  }

  for (const code of templateCodes) {
    pool.push(...templatePromptMap[code]);
  }

  return [
    ...new Set(
      pool
        .map((promptText) => normalizeQuickMoodPrompt(promptText))
        .filter((promptText): promptText is string => Boolean(promptText)),
    ),
  ];
}

function buildQuickMoodPrompts(
  context: CreationWeatherContext | null,
  batchSeed = 0,
  previousPrompts: string[] = [],
): string[] {
  const pool = buildQuickMoodPromptPool(context);
  if (pool.length <= 2) {
    return pool;
  }

  const previousSet = new Set(previousPrompts);
  const prioritizedPool = pool.filter((promptText) => !previousSet.has(promptText));
  const candidatePool = prioritizedPool.length >= 2 ? prioritizedPool : pool;
  const shuffledPool = [...candidatePool];

  for (let index = shuffledPool.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffledPool[index], shuffledPool[swapIndex]] = [shuffledPool[swapIndex], shuffledPool[index]];
  }

  return shuffledPool.slice(0, 2);
}

interface AdvancedDraft {
  input: string;
  emotion: string | null;
  scenario: string | null;
  style: string | null;
  instruments: string[];
  instrument?: string | null;
  vocalStyle: string | null;
  tempo: string | null;
}

function resolveSimpleVocalStyle(voiceOption: VoiceOption): string | null {
  return voiceOption === "auto" ? null : voiceOption;
}

function formatGenerationElapsed(seconds: number): string {
  if (seconds < 60) {
    return `${seconds}秒`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}分${remainingSeconds.toString().padStart(2, "0")}秒`;
}

function buildGenerationDisplayTitle(text: string, fallback: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  return normalized || fallback;
}

export function CreateFormSimple() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setPlaylist } = usePlayer();
  const { isAuthenticated, user } = useAuth();
  const { moodScenes, emotions } = useConfig();
  const { credits, spendCredits, getCreateMusicCost } = useCredits();
  const [, setShowInsufficientCredits] = useAtom(showInsufficientCreditsAtom);
  const [showLoginDialog, setShowLoginDialog] = useState(false);

  const advancedState = location.state as
    | {
        presetId?: string | null;
        isCustomized?: boolean;
        customConfig?: AdvancedDraft | null;
        resumeFromCreateHome?: boolean;
      }
    | undefined;
  const shouldReturnToCreateHome = Boolean(advancedState?.resumeFromCreateHome);

  // 从 location.state 获取预设场景（如果从详细页面返回）
  const initialPresetCode = advancedState?.presetId || null;
  const initialCustomConfig =
    advancedState?.isCustomized && advancedState.customConfig
      ? advancedState.customConfig
      : null;
  const savedDraft = !advancedState ? loadCreationDraft(user?.id) : null;

  const [selectedPreset, setSelectedPreset] = useState<string | null>(
    initialPresetCode || savedDraft?.presetId || null,
  );
  const [customConfig, setCustomConfig] = useState<AdvancedDraft | null>(
    initialCustomConfig || savedDraft?.customConfig || null,
  );
  const [input, setInput] = useState(
    initialCustomConfig?.input ?? savedDraft?.input ?? savedDraft?.customConfig?.input ?? "",
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStartedAt, setGenerationStartedAt] = useState<number | null>(null);
  const [generationElapsedSeconds, setGenerationElapsedSeconds] = useState(0);
  const [resumedGenerationThemeGradient, setResumedGenerationThemeGradient] =
    useState<string | null>(null);
  const [isMoodScenesExpanded, setIsMoodScenesExpanded] = useState(true);
  const [voiceOption, setVoiceOption] = useState<VoiceOption>("auto");
  const [quickMoodPrompts, setQuickMoodPrompts] = useState<string[]>(() =>
    buildQuickMoodPrompts(null),
  );
  const [quickMoodContext, setQuickMoodContext] = useState<CreationWeatherContext | null>(null);
  const [quickMoodBatchSeed, setQuickMoodBatchSeed] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const voiceMenuRef = useRef<HTMLDivElement>(null);
  const generationAbortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  const totalCredits = credits?.totalCredits ?? 0;

  // 获取当前选择的预设场景
  const currentPreset = selectedPreset
    ? moodScenes.find((p) => p.code === selectedPreset)
    : null;
  const isCustomized = customConfig !== null;
  const selectedCustomEmotionOption = customConfig?.emotion
    ? emotions.find((emotion) => emotion.code === customConfig.emotion)
    : null;
  const selectedCustomEmotionTheme =
    getVisualThemeByThemeId(selectedCustomEmotionOption?.themeConfig?.themeId) ||
    getVisualThemeByEmotionCode(selectedCustomEmotionOption?.code);
  const activeGenerationThemeGradient =
    currentPreset?.gradientClass ||
    selectedCustomEmotionTheme?.gradientClass ||
    resumedGenerationThemeGradient ||
    null;
  const hasGenerationTheme = Boolean(activeGenerationThemeGradient);

  // 页面背景渐变色（带过渡效果）
  const pageGradient = activeGenerationThemeGradient || DEFAULT_CREATE_PAGE_GRADIENT;

  const resetGenerationState = () => {
    setIsGenerating(false);
    setGenerationStartedAt(null);
    setGenerationElapsedSeconds(0);
    setResumedGenerationThemeGradient(null);
  };

  const handleCompletedGeneration = async (
    generatedMusic: FrontendMusic | null,
    options: {
      effectivePresetCode: string | null;
      effectivePreset: typeof currentPreset;
      scenePreset?: string;
    },
  ) => {
    const { effectivePresetCode, effectivePreset, scenePreset } = options;

    const normalizedGeneratedMusic: FrontendMusic | null = generatedMusic
      ? {
          ...generatedMusic,
          author: generatedMusic.author || user?.name || "我",
          authorId: generatedMusic.authorId || user?.id || generatedMusic.authorId,
          authorAvatar: generatedMusic.authorAvatar || user?.avatar,
          visibility: generatedMusic.visibility || "private",
          moodSceneId: generatedMusic.moodSceneId || effectivePresetCode || undefined,
          scenePreset: generatedMusic.scenePreset || scenePreset || undefined,
          sceneLabel:
            generatedMusic.sceneLabel || effectivePreset?.name || undefined,
          emotionType:
            generatedMusic.emotionType ||
            customConfig?.emotion ||
            effectivePreset?.defaults.emotion,
          emotionLabel:
            generatedMusic.emotionLabel ||
            selectedCustomEmotionOption?.label ||
            effectivePreset?.defaults.emotion ||
            effectivePreset?.name ||
            undefined,
          tags:
            generatedMusic.tags.length > 0
              ? generatedMusic.tags
              : Array.from(
                  new Set(
                    [
                      customConfig?.emotion,
                      effectivePreset?.defaults.emotion,
                      effectivePreset?.name,
                    ].filter(Boolean) as string[]
                  )
                ),
          emotionColor:
            generatedMusic.emotionColor ||
            selectedCustomEmotionTheme?.gradientClass ||
            effectivePreset?.gradientClass ||
            NEUTRAL_MUSIC_GRADIENT_CLASS,
        }
      : null;

    if (normalizedGeneratedMusic) {
      localStorage.setItem(
        "gm_recent_creation_seed",
        JSON.stringify({
          music: normalizedGeneratedMusic,
          createdAt: Date.now(),
          userId: user?.id || null,
        }),
      );
    }
    clearCreationDraft(user?.id);

    const buildRecentPlaylist = async () => {
      let recentMusic: FrontendMusic[] = [];

      try {
        recentMusic = await fetchRecentMyMusicForGenerationFallback(20);
      } catch {
        // Ignore fallback failure and continue with current generated music only
      }

      if (normalizedGeneratedMusic) {
        const merged = recentMusic.filter(
          (music) => music.id !== normalizedGeneratedMusic.id,
        );
        const nextPlaylist = [normalizedGeneratedMusic, ...merged];
        setPlaylist(nextPlaylist, 0, "create", "最近创作");
        return;
      }

      if (recentMusic.length > 0) {
        setPlaylist(recentMusic, 0, "create", "最近创作");
      }
    };

    await buildRecentPlaylist();
  };

  const handleGenerate = async () => {
    if (isGenerating) {
      return;
    }

    const inputValidation = validateCreationPrompt(input);
    if (inputValidation.error) {
      toast.error(inputValidation.error);
      return;
    }

    // 检查登录状态
    if (!isAuthenticated) {
      setShowLoginDialog(true);
      return;
    }

    // 检查灵感值
    if (totalCredits < 1) {
      setShowInsufficientCredits(true);
      return;
    }

    const generationStartedAt = Date.now();
    setIsGenerating(true);
    setGenerationStartedAt(generationStartedAt);
    setGenerationElapsedSeconds(0);

    const abortController = new AbortController();
    generationAbortControllerRef.current = abortController;

    try {
      const safeInput = sanitizePromptInput(
        inputValidation.value,
        FORM_LIMITS.creationPromptMaxLength,
      );
      const safeCustomInput = sanitizePromptInput(
        customConfig?.input || "",
        FORM_LIMITS.creationPromptMaxLength,
      );

      const voicePromptHint =
        voiceOption === "male"
          ? "男声演唱"
          : voiceOption === "female"
            ? "女生演唱"
            : "";

      const suggestedPrompt = resolveSuggestedPrompt(quickMoodPrompts, quickMoodContext);
      const manualPrompt = safeInput.trim() || safeCustomInput.trim();
      const basePrompt = manualPrompt || suggestedPrompt || currentPreset?.description || "自动生成";
      const prompt = voicePromptHint ? `${basePrompt}，${voicePromptHint}` : basePrompt;
      const effectivePresetCode = selectedPreset || null;
      const effectivePreset = effectivePresetCode
        ? moodScenes.find((preset) => preset.code === effectivePresetCode) || null
        : null;
      const requestedDuration =
        extractRequestedDurationSeconds(prompt) ||
        effectivePreset?.defaults.duration;

      const emotionTag = customConfig?.emotion || effectivePreset?.defaults.emotion;
      const scenePreset = customConfig?.scenario || effectivePreset?.defaults.scene;
      const selectedInstruments =
        customConfig?.instruments && customConfig.instruments.length > 0
          ? customConfig.instruments
          : customConfig?.instrument
            ? [customConfig.instrument]
            : effectivePreset?.defaults.instrument
              ? [effectivePreset.defaults.instrument]
              : [];
      const advancedConfigCandidate = {
        style: customConfig?.style || effectivePreset?.defaults.style || undefined,
        instruments: selectedInstruments.length > 0 ? selectedInstruments : undefined,
        vocalStyle: customConfig?.vocalStyle || resolveSimpleVocalStyle(voiceOption) || undefined,
        tempo: customConfig?.tempo || effectivePreset?.defaults.tempo || undefined,
        duration: requestedDuration,
      };
      const advancedConfig = Object.fromEntries(
        Object.entries(advancedConfigCandidate).filter(([, value]) => value !== undefined),
      );
      const resolvedAdvancedConfig =
        Object.keys(advancedConfig).length > 0 ? advancedConfig : undefined;

      console.log("生成音乐参数：", {
        moodSceneCode: effectivePresetCode,
        prompt,
        emotionTag,
        scenePreset,
        advancedConfig: resolvedAdvancedConfig,
      });

      // Call real API to create generation job
      const generationPayload = {
        prompt,
        moodSceneId: effectivePresetCode || undefined,
        emotionTag,
        scenePreset,
        advancedConfig: resolvedAdvancedConfig,
      };
      const jobId = await startMusicGeneration(generationPayload);

      saveActiveGenerationSession(
        {
          jobId,
          startedAt: generationStartedAt,
          route: "/create/new",
          displayTitle: buildGenerationDisplayTitle(
            basePrompt,
            effectivePreset?.name || "新作品",
          ),
          templateName: effectivePreset?.name || "自由创作",
          themeGradient: activeGenerationThemeGradient,
        },
        user?.id,
      );

      const generatedMusic = await waitForGeneratedMusic(jobId, {
        signal: abortController.signal,
      });

      if (abortController.signal.aborted || !isMountedRef.current) {
        return;
      }

      // 消耗灵感值
      await spendCredits(1, "创作音乐");

      if (abortController.signal.aborted || !isMountedRef.current) {
        return;
      }

      clearActiveGenerationSession(user?.id);

      await handleCompletedGeneration(generatedMusic, {
        effectivePresetCode,
        effectivePreset,
        scenePreset,
      });

      if (abortController.signal.aborted || !isMountedRef.current) {
        return;
      }

      // 跳转到播放Tab
      resetGenerationState();
      navigate("/play");
    } catch (error: any) {
      if (error?.name === "AbortError") {
        return;
      }
      console.error("音乐生成失败：", error);
      if (!isMountedRef.current) {
        return;
      }
      clearActiveGenerationSession(user?.id);
      resetGenerationState();
      toast.error(error.message || "生成失败，请重试");
    } finally {
      if (generationAbortControllerRef.current === abortController) {
        generationAbortControllerRef.current = null;
      }
    }
  };

  const handleAdvanced = () => {
    const draftForAdvanced: AdvancedDraft = {
      input,
      emotion: customConfig?.emotion ?? currentPreset?.defaults.emotion ?? null,
      scenario: customConfig?.scenario ?? currentPreset?.defaults.scene ?? null,
      style: customConfig?.style ?? currentPreset?.defaults.style ?? null,
      instruments:
        customConfig?.instruments && customConfig.instruments.length > 0
          ? customConfig.instruments
          : customConfig?.instrument
            ? [customConfig.instrument]
            : currentPreset?.defaults.instrument
              ? [currentPreset.defaults.instrument]
              : [],
      instrument: customConfig?.instrument ?? currentPreset?.defaults.instrument ?? null,
      vocalStyle: customConfig?.vocalStyle ?? resolveSimpleVocalStyle(voiceOption),
      tempo: customConfig?.tempo ?? currentPreset?.defaults.tempo ?? null,
    };

    // 跳转到详细配置页面，传递当前选择的预设场景
    navigate("/create/advanced", {
      replace: true,
      state: {
        presetId: selectedPreset,
        isCustomized: Boolean(input.trim()) || isCustomized || Boolean(selectedPreset),
        customConfig: draftForAdvanced,
      },
    });
  };

  const handlePresetSelect = (presetCode: string) => {
    const nextPreset = selectedPreset === presetCode ? null : presetCode;
    setSelectedPreset(nextPreset);
    if (customConfig) {
      setCustomConfig(null);
    }
  };

  const charCount = input.length;

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      generationAbortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const activeSession = loadActiveGenerationSession(user?.id);
    if (!activeSession || activeSession.route !== "/create/new") {
      return;
    }

    const abortController = new AbortController();
    generationAbortControllerRef.current = abortController;
    setIsGenerating(true);
    setGenerationStartedAt(activeSession.startedAt);
    setGenerationElapsedSeconds(
      Math.max(0, Math.floor((Date.now() - activeSession.startedAt) / 1000)),
    );
    setResumedGenerationThemeGradient(activeSession.themeGradient ?? null);

    const effectivePresetCode = selectedPreset || null;
    const effectivePreset = effectivePresetCode
      ? moodScenes.find((preset) => preset.code === effectivePresetCode) || null
      : null;
    const scenePreset = customConfig?.scenario || effectivePreset?.defaults.scene;

    void waitForGeneratedMusic(activeSession.jobId, {
      signal: abortController.signal,
    })
      .then(async (generatedMusic) => {
        if (abortController.signal.aborted || !isMountedRef.current) {
          return;
        }

        clearActiveGenerationSession(user?.id);

        await handleCompletedGeneration(generatedMusic, {
          effectivePresetCode,
          effectivePreset,
          scenePreset,
        });

        if (abortController.signal.aborted || !isMountedRef.current) {
          return;
        }

        resetGenerationState();
        navigate("/play");
      })
      .catch((error: unknown) => {
        if (
          abortController.signal.aborted ||
          (error as { name?: string } | null)?.name === "AbortError" ||
          !isMountedRef.current
        ) {
          return;
        }

        clearActiveGenerationSession(user?.id);
        resetGenerationState();
        toast.error(
          error instanceof Error ? error.message : "生成失败，请重试",
        );
      })
      .finally(() => {
        if (generationAbortControllerRef.current === abortController) {
          generationAbortControllerRef.current = null;
        }
      });

    return () => {
      abortController.abort();
    };
  // selectedPreset/customConfig/moodScenes are hydrated from persisted draft and route state on mount.
  // This effect only needs to resume the session that already belongs to the current route.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, user?.id]);

  useEffect(() => {
    if (!isGenerating || !generationStartedAt) {
      return;
    }

    setGenerationElapsedSeconds(
      Math.max(0, Math.floor((Date.now() - generationStartedAt) / 1000)),
    );

    const timer = window.setInterval(() => {
      setGenerationElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - generationStartedAt) / 1000)),
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isGenerating, generationStartedAt]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("gm:create-generating-change", {
        detail: { active: isGenerating },
      })
    );

    return () => {
      window.dispatchEvent(
        new CustomEvent("gm:create-generating-change", {
          detail: { active: false },
        })
      );
    };
  }, [isGenerating]);

  const [isVoiceMenuOpen, setIsVoiceMenuOpen] = useState(false);

  useEffect(() => {
    if (!isVoiceMenuOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!voiceMenuRef.current?.contains(event.target as Node)) {
        setIsVoiceMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isVoiceMenuOpen]);

  useEffect(() => {
    saveCreationDraft(
      {
        input,
        presetId: selectedPreset,
        customConfig,
      },
      user?.id,
    );
  }, [input, selectedPreset, customConfig, user?.id]);

  useEffect(() => {
    let isActive = true;

    getCreationWeatherContext().then((context) => {
      if (!isActive) {
        return;
      }
      setQuickMoodContext(context);
      setQuickMoodBatchSeed(0);
      setQuickMoodPrompts(buildQuickMoodPrompts(context));
    });

    return () => {
      isActive = false;
    };
  }, []);

  const handleRefreshQuickMoodPrompts = () => {
    const nextSeed = quickMoodBatchSeed + 1;
    const nextPrompts = buildQuickMoodPrompts(quickMoodContext, nextSeed, quickMoodPrompts);
    if (nextPrompts.length === 0) {
      return;
    }
    setQuickMoodBatchSeed(nextSeed);
    setQuickMoodPrompts(nextPrompts);
  };

  const handleBack = () => {
    if (isGenerating && shouldReturnToCreateHome) {
      navigate("/create", { replace: true });
      return;
    }

    navigate(-1);
  };

  return (
    <div
      className={
        isGenerating
          ? `min-h-screen pb-20 bg-gradient-to-br ${pageGradient}`
          : "min-h-screen bg-gray-50"
      }
    >
      {/* Header */}
      <div
        className={`sticky top-0 z-10 px-6 py-4 flex items-center flex-shrink-0 ${
          isGenerating
            ? hasGenerationTheme
              ? "bg-black/10 backdrop-blur-md border-b border-white/10"
              : "bg-white/60 backdrop-blur-md border-b border-slate-200/70"
            : "bg-white border-b border-gray-200"
        }`}
      >
        <button
          onClick={handleBack}
          className={`p-2 rounded-full transition-colors ${
            isGenerating
              ? hasGenerationTheme
                ? "hover:bg-white/10"
                : "hover:bg-slate-200/70"
              : "hover:bg-gray-100"
          }`}
        >
          <ArrowLeft
            className={`w-6 h-6 ${
              isGenerating
                ? hasGenerationTheme
                  ? "text-white"
                  : "text-slate-900"
                : "text-gray-900"
            }`}
          />
        </button>
        <h1
          className={`ml-4 text-lg font-semibold ${
            isGenerating
              ? hasGenerationTheme
                ? "text-white"
                : "text-slate-900"
              : "text-gray-900"
          }`}
        >
          创作音乐
        </h1>
      </div>

      {/* Main Content */}
      <div className={`px-6 py-6 ${isGenerating ? "min-h-[calc(100dvh-72px)]" : ""}`}>
        {!isGenerating ? (
          <div className="space-y-6">
            {/* 1. 此刻心情 */}
            <div>
              <label className="mb-2 inline-flex items-center gap-2 text-sm font-medium text-gray-900">
                <span className="inline-flex">
                  <ChevronDown className="h-4 w-4 text-gray-500" />
                </span>
                <span>提示词</span>
              </label>
              <div className="relative">
                <textarea
                  value={input}
                  onChange={(e) =>
                    setInput(
                      sanitizePromptInput(
                        e.target.value,
                        FORM_LIMITS.creationPromptMaxLength,
                      ),
                    )
                  }
                  placeholder="例如：又是一个睡不着的凌晨三点..."
                  className="w-full h-32 px-4 py-3 text-base border border-gray-300 rounded-xl focus:outline-none focus:border-indigo-500 resize-none bg-white/90 backdrop-blur-sm"
                  maxLength={FORM_LIMITS.creationPromptMaxLength}
                />
                <button className="absolute right-4 bottom-4 p-2 bg-indigo-100 text-indigo-600 rounded-full hover:bg-indigo-200 transition-colors">
                  <Mic className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3 px-1">
                <div ref={voiceMenuRef} className="relative inline-flex">
                  <button
                    type="button"
                    onClick={() => setIsVoiceMenuOpen((value) => !value)}
                    className="inline-flex items-center gap-1 rounded-full bg-transparent px-0 py-1 text-xs font-medium text-slate-500 transition hover:text-slate-700"
                  >
                    <span>{VOICE_OPTIONS.find((option) => option.value === voiceOption)?.label}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-slate-300 transition-transform ${
                        isVoiceMenuOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {isVoiceMenuOpen ? (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.16, ease: "easeOut" }}
                        className="absolute bottom-full left-0 z-20 mb-2 w-max min-w-0 overflow-hidden rounded-xl bg-white/95 p-0 shadow-[0_12px_30px_rgba(15,23,42,0.12)] backdrop-blur-xl"
                      >
                        {VOICE_OPTIONS.map((option) => {
                          const isSelected = voiceOption === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => {
                                setVoiceOption(option.value);
                                setIsVoiceMenuOpen(false);
                              }}
                              className={`flex w-full items-center px-2.5 py-1.5 text-left text-xs transition ${
                                isSelected
                                  ? "bg-slate-100 font-medium text-slate-900 shadow-none"
                                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                              }`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshQuickMoodPrompts}
                  className="ml-auto inline-flex items-center gap-1 rounded-full bg-transparent px-0 py-1 text-xs font-medium text-slate-500 transition hover:text-slate-700"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-slate-300" />
                  换一批
                </button>
                <p className="text-xs text-gray-400">
                  {charCount}/{FORM_LIMITS.creationPromptMaxLength}
                </p>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {quickMoodPrompts.map((promptText, index) => (
                  <button
                    key={`${promptText}-${index}`}
                    type="button"
                    onClick={() => setInput(promptText)}
                    className="rounded-full bg-white/85 px-3 py-1.5 text-xs text-slate-600 shadow-sm transition hover:bg-white hover:text-slate-900"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. 创作模板选择 */}
            <div>
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setIsMoodScenesExpanded((value) => !value)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium text-gray-900"
                >
                  <motion.span
                    animate={{ rotate: isMoodScenesExpanded ? 90 : 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="inline-flex"
                  >
                    <ChevronRight className="h-4 w-4 text-gray-500" />
                  </motion.span>
                  <span className="min-w-0 truncate">
                    <span>创作模版</span>
                    {currentPreset ? (
                      <span className="ml-1 text-gray-400">- {currentPreset.name}</span>
                    ) : null}
                  </span>
                </button>
                <button
                    onClick={handleAdvanced}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-all ${
                    isCustomized
                      ? currentPreset?.cardGradientClass
                        ? `bg-gradient-to-r ${currentPreset.cardGradientClass} text-white shadow-[0_10px_28px_rgba(79,70,229,0.20)]`
                        : "bg-white/90 text-slate-600 border border-slate-200/80 hover:bg-white hover:border-slate-300"
                      : "bg-white/90 text-slate-600 border border-slate-200/80 hover:bg-white hover:border-slate-300"
                  }`}
                >
                  <span>⚙️</span>
                  <span>自定义</span>
                </button>
              </div>

              <AnimatePresence initial={false}>
                {isMoodScenesExpanded ? (
                  <motion.div
                    key="mood-scenes-panel"
                    initial={{ height: 0, opacity: 0, marginTop: 0 }}
                    animate={{ height: "auto", opacity: 1, marginTop: 12 }}
                    exit={{ height: 0, opacity: 0, marginTop: 0 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className="overflow-hidden"
                  >
                    <div className="-mx-1 px-1">
                      <div
                        ref={scrollRef}
                        className="flex gap-3 overflow-x-auto scrollbar-hide pt-1 pb-4"
                        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                      >
                        {moodScenes.map((preset) => (
                          <motion.button
                            key={preset.code}
                            onClick={() => handlePresetSelect(preset.code)}
                            className={`relative flex-shrink-0 w-36 h-28 rounded-3xl overflow-hidden border p-3 transition-[transform,box-shadow,border-color,background-color] duration-300 ease-out ${
                              selectedPreset === preset.code
                                ? "border-white/20 shadow-[0_8px_18px_rgba(79,70,229,0.14)]"
                                : "bg-white/90 backdrop-blur-sm border-slate-200/70 shadow-[0_3px_10px_rgba(15,23,42,0.05)] hover:bg-white hover:border-slate-300/70 hover:shadow-[0_8px_18px_rgba(15,23,42,0.08)]"
                            }`}
                            whileTap={{ scale: 0.98 }}
                          >
                            {selectedPreset === preset.code && (
                              <div
                                className={`absolute inset-[1px] rounded-[22px] bg-gradient-to-br ${preset.cardGradientClass}`}
                              />
                            )}
                            <div className="relative z-10 flex h-full flex-col items-center justify-center">
                              <div className="text-3xl mb-2">{preset.emoji}</div>
                              <p
                                className={`font-bold text-sm mb-0.5 ${
                                  selectedPreset === preset.code ? "text-white" : "text-gray-900"
                                }`}
                              >
                                {preset.name}
                              </p>
                              <p
                                className={`text-xs text-center leading-tight ${
                                  selectedPreset === preset.code ? "text-white/90" : "text-gray-600"
                                }`}
                              >
                                {preset.description}
                              </p>
                            </div>
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          /* Generating State */
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center min-h-full py-12"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "linear",
              }}
              className="mb-6"
            >
              <Sparkles
                className={`w-16 h-16 drop-shadow-lg ${
                  hasGenerationTheme ? "text-white" : "text-indigo-600"
                }`}
              />
            </motion.div>

            <div className="w-full max-w-xs mb-4">
              <Waveform
                isPlaying={true}
                color={hasGenerationTheme ? "bg-white" : "bg-indigo-600"}
                size="lg"
              />
            </div>

            <p
              className={`text-lg font-medium mb-2 ${
                hasGenerationTheme
                  ? "text-white drop-shadow-md"
                  : "text-slate-900"
              }`}
            >
              正在理解你的情绪...
            </p>
            <p
              className={`text-sm ${
                hasGenerationTheme
                  ? "text-white/90 drop-shadow-md"
                  : "text-slate-600"
              }`}
            >
              生成你的专属音乐
            </p>
            <p
              className={`mt-2 text-xs ${
                hasGenerationTheme
                  ? "text-white/80 drop-shadow-md"
                  : "text-slate-500"
              }`}
            >
              已耗时 {formatGenerationElapsed(generationElapsedSeconds)}
            </p>

            <div
              className={`mt-6 relative w-48 h-1.5 rounded-full overflow-hidden ${
                hasGenerationTheme ? "bg-white/30" : "bg-slate-300"
              }`}
            >
              <motion.div
                className={`absolute inset-y-0 left-0 rounded-full ${
                  hasGenerationTheme
                    ? "bg-gradient-to-r from-white/15 via-white to-white/15"
                    : "bg-gradient-to-r from-indigo-500/15 via-indigo-600 to-indigo-500/15"
                }`}
                style={{ width: "42%" }}
                animate={{ x: ["-120%", "260%"] }}
                transition={{ duration: 1.2, repeat: Infinity, ease: "linear" }}
              />
            </div>
          </motion.div>
        )}
      </div>

      {/* Generate Button */}
      {!isGenerating && (
        <div className="sticky bottom-0 bg-white/80 backdrop-blur-md border-t border-gray-200 px-6 py-4 pb-[calc(env(safe-area-inset-bottom)+5rem)] safe-bottom flex-shrink-0">
          {/* 灵感值提示 */}
          <div
            onClick={() => navigate("/credits/tasks")}
            className={`mb-3 flex items-center justify-between px-4 py-3 rounded-xl cursor-pointer transition-all ${
              totalCredits === 0
                ? 'bg-red-50 border border-red-200 hover:bg-red-100 hover:border-red-300'
                : totalCredits < 5
                ? 'bg-amber-50 border border-amber-200 hover:bg-amber-100 hover:border-amber-300'
                : 'bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 hover:border-indigo-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles className={`w-4 h-4 ${
                totalCredits === 0
                  ? 'text-red-600'
                  : totalCredits < 5
                  ? 'text-amber-600'
                  : 'text-indigo-600'
              }`} />
              <span className={`text-sm font-medium ${
                totalCredits === 0
                  ? 'text-red-900'
                  : totalCredits < 5
                  ? 'text-amber-900'
                  : 'text-indigo-900'
              }`}>
                剩余灵感值：{totalCredits}
              </span>
            </div>
            {totalCredits === 0 ? (
              <button className="flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700">
                <Gift className="w-3.5 h-3.5" />
                去获取
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className={`text-xs ${
                  totalCredits < 5 ? 'text-amber-600' : 'text-indigo-600'
                }`}>
                  创作消耗 {getCreateMusicCost()} 个
                </span>
                <ChevronRight className={`w-3.5 h-3.5 ${
                  totalCredits < 5 ? 'text-amber-400' : 'text-indigo-400'
                }`} />
              </div>
            )}
          </div>

          <motion.button
            onClick={handleGenerate}
            disabled={totalCredits === 0 || isGenerating}
            className={`w-full py-4 rounded-2xl font-semibold text-lg transition-all shadow-lg ${
              totalCredits === 0
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : isGenerating
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}
            whileTap={totalCredits > 0 && !isGenerating ? { scale: 0.98 } : {}}
          >
            <span className="flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5" />
              {isGenerating
                ? "生成中..."
                : totalCredits === 0
                  ? '灵感值不足'
                  : '生成音乐'}
            </span>
          </motion.button>
        </div>
      )}

      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      <LoginRequiredDialog
        open={showLoginDialog}
        onOpenChange={setShowLoginDialog}
        feature="创作音乐"
        onConfirm={() => {
          setShowLoginDialog(false);
          navigate("/login");
        }}
      />
    </div>
  );
}
