import { type RefObject, useState, useRef, useEffect } from "react";
import { motion } from "motion/react";
import { ArrowLeft, Mic, Sparkles, ChevronLeft, ChevronRight, Gift } from "lucide-react";
import { FrontendMusic, NEUTRAL_MUSIC_GRADIENT_CLASS } from "../config/adapters";
import { useConfig } from "../config/ConfigContext";
import { getVisualThemeByEmotionCode, getVisualThemeByThemeId } from "../config/theme-manifest";
import { MusicNotationFlow } from "../components/MusicNotationFlow";
import { useNavigate, useLocation } from "react-router";
import { usePlayer } from "../contexts/PlayerContext";
import { useAuth } from "../contexts/AuthContext";
import { useUserCredits, useCredits } from "../contexts/CreditsContext";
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

const VOCAL_STYLE_OPTIONS = [
  { code: "auto", label: "随机声音", icon: "🎲" },
  { code: "male", label: "男声演唱", icon: "🎤" },
  { code: "female", label: "女声演唱", icon: "🎙️" },
  { code: "rap", label: "说唱", icon: "🔥" },
  { code: "choir", label: "合唱", icon: "👥" },
  { code: "deep", label: "低沉嗓音", icon: "🌑" },
  { code: "child", label: "童声", icon: "🧒" },
  { code: "instrumental", label: "纯音乐", icon: "🎼" },
] as const;

function resolveOptionCode<T extends { code: string; label: string }>(
  options: T[],
  value: string | null | undefined
): string | null {
  if (!value) return null;
  return options.find((option) => option.code === value || option.label === value)?.code || value;
}

function resolveOptionCodes<T extends { code: string; label: string }>(
  options: T[],
  values: string | string[] | null | undefined,
): string[] {
  const valueList = Array.isArray(values) ? values : values ? [values] : [];
  return Array.from(
    new Set(
      valueList
        .map((value) => resolveOptionCode(options, value))
        .filter((value): value is string => Boolean(value)),
    ),
  );
}

function areStringArraysEqual(first: string[], second: string[]): boolean {
  return (
    first.length === second.length &&
    first.every((value, index) => value === second[index])
  );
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

export function CreateFormAdvanced() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setPlaylist } = usePlayer();
  const { isAuthenticated, user } = useAuth();
  const { credits, spendCredits } = useUserCredits();
  const { getCreateMusicCost } = useCredits();
  const [, setShowInsufficientCredits] = useAtom(showInsufficientCreditsAtom);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const { emotions, scenes, styles, instruments, tempos, moodScenes } = useConfig();
  const totalCredits = credits?.totalCredits ?? 0;

  const routeState = location.state as
    | {
        presetId?: string | null;
        isCustomized?: boolean;
        customConfig?: AdvancedDraft | null;
        resumeFromCreateHome?: boolean;
      }
    | undefined;
  const shouldReturnToCreateHome = Boolean(routeState?.resumeFromCreateHome);

  // 从 location.state 获取预设场景（如果从简化页面跳转过来）
  const presetId = routeState?.presetId;
  const preset = presetId
    ? moodScenes.find((p) => p.code === presetId)
    : null;
  const existingCustomConfig = routeState?.customConfig ?? null;
  const savedDraft = !routeState ? loadCreationDraft(user?.id) : null;

  const defaultDraft: AdvancedDraft = {
    input: "",
    emotion: resolveOptionCode(emotions, preset?.defaults.emotion || null),
    scenario: resolveOptionCode(scenes, preset?.defaults.scene || null),
    style: resolveOptionCode(styles, preset?.defaults.style || null),
    instruments: resolveOptionCodes(instruments, preset?.defaults.instrument || null),
    instrument: resolveOptionCode(instruments, preset?.defaults.instrument || null),
    vocalStyle: null,
    tempo: resolveOptionCode(tempos, preset?.defaults.tempo || null),
  };
  const initialDraft: AdvancedDraft = existingCustomConfig
    ? {
        ...defaultDraft,
        input: existingCustomConfig.input ?? defaultDraft.input,
        emotion: resolveOptionCode(emotions, existingCustomConfig.emotion),
        scenario: resolveOptionCode(scenes, existingCustomConfig.scenario),
        style: resolveOptionCode(styles, existingCustomConfig.style),
        instruments: resolveOptionCodes(
          instruments,
          existingCustomConfig.instruments?.length
            ? existingCustomConfig.instruments
            : existingCustomConfig.instrument,
        ),
        instrument: resolveOptionCode(instruments, existingCustomConfig.instrument),
        vocalStyle: existingCustomConfig.vocalStyle || null,
        tempo: resolveOptionCode(tempos, existingCustomConfig.tempo),
      }
    : savedDraft?.customConfig
      ? {
          ...defaultDraft,
          input: savedDraft.customConfig.input || savedDraft.input || defaultDraft.input,
          emotion: resolveOptionCode(emotions, savedDraft.customConfig.emotion),
          scenario: resolveOptionCode(scenes, savedDraft.customConfig.scenario),
          style: resolveOptionCode(styles, savedDraft.customConfig.style),
          instruments: resolveOptionCodes(
            instruments,
            savedDraft.customConfig.instruments?.length
              ? savedDraft.customConfig.instruments
              : savedDraft.customConfig.instrument,
          ),
          instrument: resolveOptionCode(instruments, savedDraft.customConfig.instrument),
          vocalStyle: savedDraft.customConfig.vocalStyle || null,
          tempo: resolveOptionCode(tempos, savedDraft.customConfig.tempo),
        }
    : defaultDraft;

  // 根据预设场景初始化选择状态
  const [input, setInput] = useState(initialDraft.input);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStartedAt, setGenerationStartedAt] = useState<number | null>(null);
  const [generationElapsedSeconds, setGenerationElapsedSeconds] = useState(0);
  const [resumedGenerationThemeGradient, setResumedGenerationThemeGradient] =
    useState<string | null>(null);
  const [selectedEmotion, setSelectedEmotion] = useState<string | null>(
    initialDraft.emotion
  );
  const [selectedScenario, setSelectedScenario] = useState<string | null>(
    initialDraft.scenario
  );
  const [selectedStyle, setSelectedStyle] = useState<string | null>(
    initialDraft.style
  );
  const [selectedInstruments, setSelectedInstruments] = useState<string[]>(
    initialDraft.instruments
  );
  const [selectedVocalStyle, setSelectedVocalStyle] = useState<string | null>(
    initialDraft.vocalStyle
  );
  const [selectedTempo, setSelectedTempo] = useState<string | null>(
    initialDraft.tempo
  );

  // 滚动容器引用
  const emotionScrollRef = useRef<HTMLDivElement>(null);
  const scenarioScrollRef = useRef<HTMLDivElement>(null);
  const styleScrollRef = useRef<HTMLDivElement>(null);
  const instrumentScrollRef = useRef<HTMLDivElement>(null);
  const tempoScrollRef = useRef<HTMLDivElement>(null);
  const generationAbortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  // 滚动状态
  const [showEmotionLeftArrow, setShowEmotionLeftArrow] = useState(false);
  const [showEmotionRightArrow, setShowEmotionRightArrow] = useState(true);
  const [showScenarioLeftArrow, setShowScenarioLeftArrow] = useState(false);
  const [showScenarioRightArrow, setShowScenarioRightArrow] = useState(true);
  const [showStyleLeftArrow, setShowStyleLeftArrow] = useState(false);
  const [showStyleRightArrow, setShowStyleRightArrow] = useState(true);
  const [showInstrumentLeftArrow, setShowInstrumentLeftArrow] = useState(false);
  const [showInstrumentRightArrow, setShowInstrumentRightArrow] = useState(true);
  const [showTempoLeftArrow, setShowTempoLeftArrow] = useState(false);
  const [showTempoRightArrow, setShowTempoRightArrow] = useState(true);

  // 检查滚动状态
  const checkScroll = (
    element: HTMLDivElement | null,
    setLeft: (show: boolean) => void,
    setRight: (show: boolean) => void
  ) => {
    if (!element) return;
    const { scrollLeft, scrollWidth, clientWidth } = element;
    setLeft(scrollLeft > 10);
    setRight(scrollLeft < scrollWidth - clientWidth - 10);
  };

  // 滚动函数
  const scroll = (ref: RefObject<HTMLDivElement>, direction: "left" | "right") => {
    if (!ref.current) return;
    const scrollAmount = 200;
    ref.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
  };

  // 监听滚动事件
  useEffect(() => {
    const emotionEl = emotionScrollRef.current;
    const scenarioEl = scenarioScrollRef.current;
    const styleEl = styleScrollRef.current;
    const instrumentEl = instrumentScrollRef.current;
    const tempoEl = tempoScrollRef.current;

    const handleEmotionScroll = () =>
      checkScroll(emotionEl, setShowEmotionLeftArrow, setShowEmotionRightArrow);
    const handleScenarioScroll = () =>
      checkScroll(scenarioEl, setShowScenarioLeftArrow, setShowScenarioRightArrow);
    const handleStyleScroll = () =>
      checkScroll(styleEl, setShowStyleLeftArrow, setShowStyleRightArrow);
    const handleInstrumentScroll = () =>
      checkScroll(instrumentEl, setShowInstrumentLeftArrow, setShowInstrumentRightArrow);
    const handleTempoScroll = () =>
      checkScroll(tempoEl, setShowTempoLeftArrow, setShowTempoRightArrow);

    emotionEl?.addEventListener("scroll", handleEmotionScroll);
    scenarioEl?.addEventListener("scroll", handleScenarioScroll);
    styleEl?.addEventListener("scroll", handleStyleScroll);
    instrumentEl?.addEventListener("scroll", handleInstrumentScroll);
    tempoEl?.addEventListener("scroll", handleTempoScroll);

    // 初始检查
    handleEmotionScroll();
    handleScenarioScroll();
    handleStyleScroll();
    handleInstrumentScroll();
    handleTempoScroll();

    return () => {
      emotionEl?.removeEventListener("scroll", handleEmotionScroll);
      scenarioEl?.removeEventListener("scroll", handleScenarioScroll);
      styleEl?.removeEventListener("scroll", handleStyleScroll);
      instrumentEl?.removeEventListener("scroll", handleInstrumentScroll);
      tempoEl?.removeEventListener("scroll", handleTempoScroll);
    };
  }, []);

  const currentDraft: AdvancedDraft = {
    input,
    emotion: selectedEmotion,
    scenario: selectedScenario,
    style: selectedStyle,
    instruments: selectedInstruments,
    instrument: selectedInstruments[0] || null,
    vocalStyle: selectedVocalStyle,
    tempo: selectedTempo,
  };

  const selectedEmotionOption = selectedEmotion
    ? emotions.find((emotion) => emotion.code === selectedEmotion)
    : null;
  const selectedEmotionTheme =
    getVisualThemeByThemeId(selectedEmotionOption?.themeConfig?.themeId) ||
    getVisualThemeByEmotionCode(selectedEmotionOption?.code);
  const activeGenerationThemeGradient =
    selectedEmotionTheme?.gradientClass || resumedGenerationThemeGradient || null;
  const hasGenerationTheme = Boolean(activeGenerationThemeGradient);
  const pageGradient = activeGenerationThemeGradient || "from-white via-white to-white";
  const selectedScenarioOption = selectedScenario
    ? scenes.find((scene) => scene.code === selectedScenario)
    : null;
  const selectedStyleOption = selectedStyle
    ? styles.find((style) => style.code === selectedStyle)
    : null;
  const selectedInstrumentLabel =
    selectedInstruments.length > 0
      ? selectedInstruments
          .map((code) => instruments.find((instrument) => instrument.code === code)?.label || code)
          .join("、")
      : null;
  const selectedVocalStyleOption =
    VOCAL_STYLE_OPTIONS.find((option) => option.code === (selectedVocalStyle || "auto")) ||
    VOCAL_STYLE_OPTIONS[0];
  const selectedTempoOption = selectedTempo
    ? tempos.find((tempo) => tempo.code === selectedTempo)
    : null;

  const isCustomized =
    currentDraft.input.trim() !== defaultDraft.input ||
    currentDraft.emotion !== defaultDraft.emotion ||
    currentDraft.scenario !== defaultDraft.scenario ||
    currentDraft.style !== defaultDraft.style ||
    !areStringArraysEqual(currentDraft.instruments, defaultDraft.instruments) ||
    currentDraft.vocalStyle !== defaultDraft.vocalStyle ||
    currentDraft.tempo !== defaultDraft.tempo;

  const renderSectionTitle = (title: string, selectedLabel?: string | null) => (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h3 className="text-sm font-medium text-gray-700">
        {title} <span className="text-xs text-gray-400">（可选）</span>
      </h3>
      {selectedLabel ? (
        <span className="max-w-[45%] truncate text-xs font-medium text-gray-500">
          {selectedLabel}
        </span>
      ) : null}
    </div>
  );

  const handleBack = () => {
    if (isGenerating && shouldReturnToCreateHome) {
      navigate("/create", { replace: true });
      return;
    }

    navigate("/create/new", {
      replace: true,
      state: {
        presetId: presetId || null,
        isCustomized,
        customConfig: isCustomized ? currentDraft : null,
      },
    });
  };

  const resetGenerationState = () => {
    setIsGenerating(false);
    setGenerationStartedAt(null);
    setGenerationElapsedSeconds(0);
    setResumedGenerationThemeGradient(null);
  };

  const handleCompletedGeneration = async (
    generatedMusic: FrontendMusic | null,
  ) => {
    clearCreationDraft(user?.id);

    const normalizedGeneratedMusic: FrontendMusic | null = generatedMusic
      ? {
          ...generatedMusic,
          author: generatedMusic.author || user?.name || "我",
          authorId: generatedMusic.authorId || user?.id || generatedMusic.authorId,
          authorAvatar: generatedMusic.authorAvatar || user?.avatar,
          visibility: generatedMusic.visibility || "private",
          emotionType: generatedMusic.emotionType || selectedEmotion || undefined,
          emotionLabel:
            generatedMusic.emotionLabel || selectedEmotionOption?.label || undefined,
          emotionColor:
            generatedMusic.emotionColor ||
            selectedEmotionTheme?.gradientClass ||
            NEUTRAL_MUSIC_GRADIENT_CLASS,
        }
      : null;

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

    if (!isAuthenticated) {
      setShowLoginDialog(true);
      return;
    }

    const totalCredits = credits?.totalCredits ?? 0;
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

      // Build prompt from selections
      const parts: string[] = [];
      if (safeInput.trim()) parts.push(safeInput.trim());
      if (selectedEmotionOption) parts.push(`情绪: ${selectedEmotionOption.label}`);
      if (selectedScenarioOption) parts.push(`场景: ${selectedScenarioOption.label}`);
      const prompt = parts.join(', ') || '随机创作';
      const requestedDuration =
        extractRequestedDurationSeconds(safeInput) ||
        preset?.defaults.duration;
      const advancedConfigCandidate = {
        style: selectedStyle || undefined,
        instruments: selectedInstruments.length > 0 ? selectedInstruments : undefined,
        vocalStyle: selectedVocalStyle || undefined,
        tempo: selectedTempo || undefined,
        duration: requestedDuration,
      };
      const advancedConfig = Object.fromEntries(
        Object.entries(advancedConfigCandidate).filter(([, value]) => value !== undefined),
      );
      const resolvedAdvancedConfig =
        Object.keys(advancedConfig).length > 0 ? advancedConfig : undefined;

      // Create music generation job
      const generationPayload = {
        prompt,
        emotionTag: selectedEmotion || undefined,
        scenePreset: selectedScenario || undefined,
        advancedConfig: resolvedAdvancedConfig,
      };
      const jobId = await startMusicGeneration(generationPayload);

      saveActiveGenerationSession(
        {
          jobId,
          startedAt: generationStartedAt,
          route: "/create/advanced",
          displayTitle: buildGenerationDisplayTitle(
            safeInput || selectedStyleOption?.label || "新作品",
            "新作品",
          ),
          templateName: selectedScenarioOption?.label || "自由创作",
          themeGradient: selectedEmotionTheme?.gradientClass || null,
        },
        user?.id,
      );

      const generatedMusic = await waitForGeneratedMusic(jobId, {
        signal: abortController.signal,
      });

      if (abortController.signal.aborted || !isMountedRef.current) {
        return;
      }

      // Spend credits
      await spendCredits(1, "创作音乐");
      if (abortController.signal.aborted || !isMountedRef.current) {
        return;
      }
      clearActiveGenerationSession(user?.id);

      await handleCompletedGeneration(generatedMusic);

      if (abortController.signal.aborted || !isMountedRef.current) {
        return;
      }

      resetGenerationState();
      navigate("/play");
    } catch (error: any) {
      if (error?.name === "AbortError") {
        return;
      }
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

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      generationAbortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const activeSession = loadActiveGenerationSession(user?.id);
    if (!activeSession || activeSession.route !== "/create/advanced") {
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

    void waitForGeneratedMusic(activeSession.jobId, {
      signal: abortController.signal,
    })
      .then(async (generatedMusic) => {
        if (abortController.signal.aborted || !isMountedRef.current) {
          return;
        }

        clearActiveGenerationSession(user?.id);
        await handleCompletedGeneration(generatedMusic);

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
  // Selected options come from the persisted draft on mount; this effect resumes the stored job for the advanced route.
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
    saveCreationDraft(
      {
        input,
        presetId: presetId || savedDraft?.presetId || null,
        customConfig: currentDraft,
      },
      user?.id,
    );
  }, [
    input,
    selectedEmotion,
    selectedScenario,
    selectedStyle,
    selectedInstruments,
    selectedVocalStyle,
    selectedTempo,
    presetId,
    savedDraft?.presetId,
    user?.id,
  ]);

  const charCount = input.length;
  const getEmotionButtonClass = (isSelected: boolean, colorClass: string) =>
    isSelected
      ? `${colorClass} text-white border border-transparent shadow-[0_8px_18px_rgba(15,23,42,0.14)] ring-1 ring-white/25`
      : "bg-white/92 text-gray-700 border border-slate-200/80 shadow-[0_3px_10px_rgba(15,23,42,0.05)] hover:bg-white hover:border-slate-300 hover:shadow-[0_8px_18px_rgba(15,23,42,0.08)]";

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

  return (
    <div
      className={
        isGenerating
          ? `min-h-screen bg-gradient-to-br ${pageGradient}`
          : "min-h-screen bg-gray-50"
      }
    >
      {/* Header */}
      <div
        className={`sticky top-0 z-10 px-6 py-4 flex items-center border-b flex-shrink-0 ${
          isGenerating
            ? hasGenerationTheme
              ? "bg-black/10 backdrop-blur-md border-white/10"
              : "bg-white/60 backdrop-blur-md border-slate-200/70"
            : "bg-white border-gray-200"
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
          详细配置
        </h1>
      </div>

      {/* Main Content */}
      <div className={`px-6 py-6 ${isGenerating ? "min-h-[calc(100dvh-72px)]" : ""}`}>
        {!isGenerating ? (
          <div className="space-y-6">
            {/* 显示当前预设场景（如果有） */}
            {preset && (
              <div
                className={`rounded-2xl p-4 bg-gradient-to-br ${preset.cardGradientClass} text-white`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-3xl">{preset.emoji}</span>
                  <div>
                    <p className="font-bold text-lg">{preset.name}</p>
                    <p className="text-sm text-white/90">{preset.description}</p>
                  </div>
                </div>
                <p className="text-xs text-white/80 mt-2">
                  💡 以下选项已根据该场景预设。您可以继续调整或保持默认。
                </p>
              </div>
            )}

            {/* 1. 情绪 */}
            <div>
              {renderSectionTitle("情绪", selectedEmotionOption?.label)}
              <div className="relative">
                {showEmotionLeftArrow && (
                  <button
                    onClick={() => scroll(emotionScrollRef, "left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                )}
                <div className="-mx-1 px-1">
                <div
                  ref={emotionScrollRef}
                  className="flex gap-2 overflow-x-auto scrollbar-hide pt-1 pb-3"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {emotions.map((emotion) => (
                    <button
                      key={emotion.code}
                      onClick={() =>
                        setSelectedEmotion(
                          selectedEmotion === emotion.code ? null : emotion.code
                        )
                      }
                      className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ${
                        getEmotionButtonClass(selectedEmotion === emotion.code, emotion.colorClass)
                      }`}
                    >
                      {emotion.label}
                    </button>
                  ))}
                </div>
                </div>
                {showEmotionRightArrow && (
                  <button
                    onClick={() => scroll(emotionScrollRef, "right")}
                    className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                  </button>
                )}
              </div>
            </div>

            {/* 2. 选择使用场景 */}
            <div>
              {renderSectionTitle("使用场景", selectedScenarioOption?.label)}
              <div className="relative">
                {showScenarioLeftArrow && (
                  <button
                    onClick={() => scroll(scenarioScrollRef, "left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                )}
                <div className="-mx-1 px-1">
                <div
                  ref={scenarioScrollRef}
                  className="flex gap-2 overflow-x-auto scrollbar-hide pt-1 pb-3"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {scenes.map((scenario) => (
                    <button
                      key={scenario.code}
                      onClick={() =>
                        setSelectedScenario(
                          selectedScenario === scenario.code ? null : scenario.code
                        )
                      }
                      className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 border-2 rounded-xl transition-all ${
                        selectedScenario === scenario.code
                          ? "border-indigo-500 bg-indigo-500 shadow-[0_8px_18px_rgba(99,102,241,0.16)] ring-1 ring-indigo-200/50"
                          : "bg-white border-slate-200/80 shadow-[0_3px_10px_rgba(15,23,42,0.05)] hover:border-indigo-300 hover:bg-indigo-50 hover:shadow-[0_8px_18px_rgba(99,102,241,0.08)]"
                      }`}
                    >
                      <span className="text-lg">{scenario.icon}</span>
                      <span
                        className={`text-sm font-medium ${
                          selectedScenario === scenario.code
                            ? "text-white"
                            : "text-gray-700"
                        }`}
                      >
                        {scenario.label}
                      </span>
                    </button>
                  ))}
                </div>
                </div>
                {showScenarioRightArrow && (
                  <button
                    onClick={() => scroll(scenarioScrollRef, "right")}
                    className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                  </button>
                )}
              </div>
            </div>

            {/* 3. 提示词 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                提示词{" "}
                <span className="text-xs text-gray-400">（可选）</span>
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
                  className="w-full h-32 px-4 py-3 text-base border-2 border-gray-200 rounded-2xl focus:outline-none focus:border-indigo-500 resize-none"
                  maxLength={FORM_LIMITS.creationPromptMaxLength}
                />
                <button className="absolute right-4 bottom-4 p-2 bg-indigo-100 text-indigo-600 rounded-full hover:bg-indigo-200 transition-colors">
                  <Mic className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center justify-end mt-2">
                <p className="text-xs text-gray-500">
                  {charCount}/{FORM_LIMITS.creationPromptMaxLength}
                </p>
              </div>
            </div>

            {/* 4. 音乐风格 */}
            <div>
              {renderSectionTitle("音乐风格", selectedStyleOption?.label)}
              <div className="relative">
                {showStyleLeftArrow && (
                  <button
                    onClick={() => scroll(styleScrollRef, "left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                )}
                <div className="-mx-1 px-1">
                <div
                  ref={styleScrollRef}
                  className="flex gap-2 overflow-x-auto scrollbar-hide pt-1 pb-3"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {styles.map((style) => (
                    <button
                      key={style.code}
                      onClick={() =>
                        setSelectedStyle(
                          selectedStyle === style.code ? null : style.code
                        )
                      }
                      className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 border-2 rounded-xl transition-all ${
                        selectedStyle === style.code
                          ? "border-purple-500 bg-purple-500 shadow-[0_8px_18px_rgba(168,85,247,0.16)] ring-1 ring-purple-200/50"
                          : "bg-white border-slate-200/80 shadow-[0_3px_10px_rgba(15,23,42,0.05)] hover:border-purple-300 hover:bg-purple-50 hover:shadow-[0_8px_18px_rgba(168,85,247,0.08)]"
                      }`}
                    >
                      <span className="text-lg">{style.icon}</span>
                      <span
                        className={`text-sm font-medium ${
                          selectedStyle === style.code ? "text-white" : "text-gray-700"
                        }`}
                      >
                        {style.label}
                      </span>
                    </button>
                  ))}
                </div>
                </div>
                {showStyleRightArrow && (
                  <button
                    onClick={() => scroll(styleScrollRef, "right")}
                    className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                  </button>
                )}
              </div>
            </div>

            {/* 5. 乐器 */}
            <div>
              {renderSectionTitle("乐器", selectedInstrumentLabel)}
              <div className="relative">
                {showInstrumentLeftArrow && (
                  <button
                    onClick={() => scroll(instrumentScrollRef, "left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                )}
                <div className="-mx-1 px-1">
                <div
                  ref={instrumentScrollRef}
                  className="flex gap-2 overflow-x-auto scrollbar-hide pt-1 pb-3"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {instruments.map((instrument) => (
                    <button
                      key={instrument.code}
                      onClick={() =>
                        setSelectedInstruments((current) =>
                          current.includes(instrument.code)
                            ? current.filter((code) => code !== instrument.code)
                            : [...current, instrument.code],
                        )
                      }
                      className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 border-2 rounded-xl transition-all ${
                        selectedInstruments.includes(instrument.code)
                          ? "border-rose-500 bg-rose-500 shadow-[0_8px_18px_rgba(244,63,94,0.16)] ring-1 ring-rose-200/50"
                          : "bg-white border-slate-200/80 shadow-[0_3px_10px_rgba(15,23,42,0.05)] hover:border-rose-300 hover:bg-rose-50 hover:shadow-[0_8px_18px_rgba(244,63,94,0.08)]"
                      }`}
                    >
                      <span className="text-lg">{instrument.icon}</span>
                      <span
                        className={`text-sm font-medium ${
                          selectedInstruments.includes(instrument.code)
                            ? "text-white"
                            : "text-gray-700"
                        }`}
                      >
                        {instrument.label}
                      </span>
                    </button>
                  ))}
                </div>
                </div>
                {showInstrumentRightArrow && (
                  <button
                    onClick={() => scroll(instrumentScrollRef, "right")}
                    className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                  </button>
                )}
              </div>
            </div>

            {/* 6. 声音表现 */}
            <div>
              {renderSectionTitle("声音表现", selectedVocalStyleOption.label)}
              <div className="-mx-1 px-1">
                <div
                  className="flex gap-2 overflow-x-auto scrollbar-hide pt-1 pb-3"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {VOCAL_STYLE_OPTIONS.map((option) => {
                    const isSelected = (selectedVocalStyle || "auto") === option.code;
                    return (
                      <button
                        key={option.code}
                        onClick={() =>
                          setSelectedVocalStyle(option.code === "auto" ? null : option.code)
                        }
                        className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 border-2 rounded-xl transition-all ${
                          isSelected
                            ? "border-sky-500 bg-sky-500 shadow-[0_8px_18px_rgba(14,165,233,0.16)] ring-1 ring-sky-200/50"
                            : "bg-white border-slate-200/80 shadow-[0_3px_10px_rgba(15,23,42,0.05)] hover:border-sky-300 hover:bg-sky-50 hover:shadow-[0_8px_18px_rgba(14,165,233,0.08)]"
                        }`}
                      >
                        <span className="text-lg">{option.icon}</span>
                        <span
                          className={`text-sm font-medium ${
                            isSelected ? "text-white" : "text-gray-700"
                          }`}
                        >
                          {option.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 7. 节奏快慢 */}
            <div>
              {renderSectionTitle("节奏快慢", selectedTempoOption?.label)}
              <div className="relative">
                {showTempoLeftArrow && (
                  <button
                    onClick={() => scroll(tempoScrollRef, "left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                )}
                <div className="-mx-1 px-1">
                <div
                  ref={tempoScrollRef}
                  className="flex gap-2 overflow-x-auto scrollbar-hide pt-1 pb-3"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {tempos.map((tempo) => (
                    <button
                      key={tempo.code}
                      onClick={() =>
                        setSelectedTempo(
                          selectedTempo === tempo.code ? null : tempo.code
                        )
                      }
                      className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 border-2 rounded-xl transition-all ${
                        selectedTempo === tempo.code
                          ? "border-teal-500 bg-teal-500 shadow-[0_8px_18px_rgba(20,184,166,0.16)] ring-1 ring-teal-200/50"
                          : "bg-white border-slate-200/80 shadow-[0_3px_10px_rgba(15,23,42,0.05)] hover:border-teal-300 hover:bg-teal-50 hover:shadow-[0_8px_18px_rgba(20,184,166,0.08)]"
                      }`}
                    >
                      <span className="text-lg">{tempo.icon}</span>
                      <span
                        className={`text-sm font-medium ${
                          selectedTempo === tempo.code ? "text-white" : "text-gray-700"
                        }`}
                      >
                        {tempo.label}
                      </span>
                    </button>
                  ))}
                </div>
                </div>
                {showTempoRightArrow && (
                  <button
                    onClick={() => scroll(tempoScrollRef, "right")}
                    className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                  </button>
                )}
              </div>
            </div>

            {/* 提示文字 */}
            <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
              <p className="text-xs text-blue-900">
                💡 <span className="font-medium">智能创作提示</span>
                <br />
                所有选项均为可选。如果不选择任何内容，AI
                将根据当前时间、天气等环境因素，为您自动生成独特的音乐作品。
              </p>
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
                className={`w-16 h-16 ${
                  hasGenerationTheme ? "text-white drop-shadow-lg" : "text-indigo-600"
                }`}
              />
            </motion.div>

            <div className="w-full max-w-xs mb-4">
              <MusicNotationFlow
                themeGradient={
                  selectedEmotionTheme?.gradientClass ||
                  resumedGenerationThemeGradient
                }
                size="lg"
              />
            </div>

            <p
              className={`text-lg font-medium mb-2 ${
                hasGenerationTheme
                  ? "text-white drop-shadow-md"
                  : "text-gray-900"
              }`}
            >
              正在理解你的情绪...
            </p>
            <p
              className={`text-sm ${
                hasGenerationTheme
                  ? "text-white/90 drop-shadow-md"
                  : "text-gray-600"
              }`}
            >
              正在生成你的专属音乐
            </p>
            <p
              className={`mt-2 text-xs ${
                hasGenerationTheme
                  ? "text-white/80 drop-shadow-md"
                  : "text-gray-500"
              }`}
            >
              已耗时 {formatGenerationElapsed(generationElapsedSeconds)}
            </p>

            <div
              className={`mt-6 relative w-48 h-1.5 rounded-full overflow-hidden ${
                hasGenerationTheme ? "bg-white/30" : "bg-gray-200"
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
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 pb-[calc(env(safe-area-inset-bottom)+5rem)] safe-bottom flex-shrink-0">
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
