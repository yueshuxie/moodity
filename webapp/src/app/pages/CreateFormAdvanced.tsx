import { type RefObject, useState, useRef, useEffect } from "react";
import { motion } from "motion/react";
import { ArrowLeft, Mic, Sparkles, ChevronLeft, ChevronRight, Gift } from "lucide-react";
import { FrontendMusic } from "../config/adapters";
import { useConfig } from "../config/ConfigContext";
import { Waveform } from "../components/Waveform";
import { useNavigate, useLocation } from "react-router";
import { usePlayer } from "../contexts/PlayerContext";
import { useAuth } from "../contexts/AuthContext";
import { useUserCredits } from "../contexts/CreditsContext";
import { useAtom } from "jotai";
import { showInsufficientCreditsAtom } from "../contexts/CreditsContext";
import { toast } from "sonner";
import { LoginRequiredDialog } from "../components/LoginRequiredDialog";
import {
  createMusicAndWaitForCompletion,
  extractRequestedDurationSeconds,
  fetchRecentMyMusicForGenerationFallback,
} from "../services/musicGeneration";

interface AdvancedDraft {
  input: string;
  emotion: string | null;
  scenario: string | null;
  style: string | null;
  instrument: string | null;
  tempo: string | null;
}

const DEFAULT_LONG_SONG_DURATION_SECONDS = 180;

function resolveOptionCode<T extends { code: string; label: string }>(
  options: T[],
  value: string | null | undefined
): string | null {
  if (!value) return null;
  return options.find((option) => option.code === value || option.label === value)?.code || value;
}

export function CreateFormAdvanced() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setPlaylist } = usePlayer();
  const { isAuthenticated, user } = useAuth();
  const { credits, spendCredits } = useUserCredits();
  const [, setShowInsufficientCredits] = useAtom(showInsufficientCreditsAtom);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const { emotions, scenes, styles, instruments, tempos, moodScenes } = useConfig();
  const totalCredits = credits?.totalCredits ?? 0;

  const routeState = location.state as
    | {
        presetId?: string | null;
        isCustomized?: boolean;
        customConfig?: AdvancedDraft | null;
      }
    | undefined;

  // 从 location.state 获取预设场景（如果从简化页面跳转过来）
  const presetId = routeState?.presetId;
  const preset = presetId
    ? moodScenes.find((p) => p.code === presetId)
    : null;
  const existingCustomConfig = routeState?.customConfig ?? null;

  const defaultDraft: AdvancedDraft = {
    input: "",
    emotion: resolveOptionCode(emotions, preset?.defaults.emotion || null),
    scenario: resolveOptionCode(scenes, preset?.defaults.scene || null),
    style: resolveOptionCode(styles, preset?.defaults.style || null),
    instrument: resolveOptionCode(instruments, preset?.defaults.instrument || null),
    tempo: resolveOptionCode(tempos, preset?.defaults.tempo || null),
  };
  const initialDraft: AdvancedDraft = existingCustomConfig
    ? {
        ...defaultDraft,
        input: existingCustomConfig.input ?? defaultDraft.input,
        emotion: resolveOptionCode(emotions, existingCustomConfig.emotion),
        scenario: resolveOptionCode(scenes, existingCustomConfig.scenario),
        style: resolveOptionCode(styles, existingCustomConfig.style),
        instrument: resolveOptionCode(instruments, existingCustomConfig.instrument),
        tempo: resolveOptionCode(tempos, existingCustomConfig.tempo),
      }
    : defaultDraft;

  // 根据预设场景初始化选择状态
  const [input, setInput] = useState(initialDraft.input);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedEmotion, setSelectedEmotion] = useState<string | null>(
    initialDraft.emotion
  );
  const [selectedScenario, setSelectedScenario] = useState<string | null>(
    initialDraft.scenario
  );
  const [selectedStyle, setSelectedStyle] = useState<string | null>(
    initialDraft.style
  );
  const [selectedInstrument, setSelectedInstrument] = useState<string | null>(
    initialDraft.instrument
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
    instrument: selectedInstrument,
    tempo: selectedTempo,
  };

  const selectedEmotionOption = selectedEmotion
    ? emotions.find((emotion) => emotion.code === selectedEmotion)
    : null;
  const selectedScenarioOption = selectedScenario
    ? scenes.find((scene) => scene.code === selectedScenario)
    : null;
  const selectedStyleOption = selectedStyle
    ? styles.find((style) => style.code === selectedStyle)
    : null;
  const selectedInstrumentOption = selectedInstrument
    ? instruments.find((instrument) => instrument.code === selectedInstrument)
    : null;
  const selectedTempoOption = selectedTempo
    ? tempos.find((tempo) => tempo.code === selectedTempo)
    : null;

  const isCustomized =
    currentDraft.input.trim() !== defaultDraft.input ||
    currentDraft.emotion !== defaultDraft.emotion ||
    currentDraft.scenario !== defaultDraft.scenario ||
    currentDraft.style !== defaultDraft.style ||
    currentDraft.instrument !== defaultDraft.instrument ||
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
    navigate("/create/new", {
      replace: true,
      state: {
        presetId: presetId || null,
        isCustomized,
        customConfig: isCustomized ? currentDraft : null,
      },
    });
  };

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      setShowLoginDialog(true);
      return;
    }

    const totalCredits = credits?.totalCredits ?? 0;
    if (totalCredits < 1) {
      setShowInsufficientCredits(true);
      return;
    }

    setIsGenerating(true);

    try {
      // Build prompt from selections
      const parts: string[] = [];
      if (input.trim()) parts.push(input.trim());
      if (selectedEmotionOption) parts.push(`情绪: ${selectedEmotionOption.label}`);
      if (selectedScenarioOption) parts.push(`场景: ${selectedScenarioOption.label}`);
      const prompt = parts.join(', ') || '随机创作';
      const requestedDuration =
        extractRequestedDurationSeconds(input) ||
        preset?.defaults.duration ||
        DEFAULT_LONG_SONG_DURATION_SECONDS;

      // Create music generation job
      const generatedMusic = await createMusicAndWaitForCompletion({
        prompt,
        emotionTag: selectedEmotion || undefined,
        scenePreset: selectedScenario || undefined,
        advancedConfig: {
          style: selectedStyle || undefined,
          instruments: selectedInstrument ? [selectedInstrument] : undefined,
          tempo: selectedTempo || undefined,
          duration: requestedDuration,
        },
      });

      // Spend credits
      await spendCredits(1, "创作音乐");

      setIsGenerating(false);

      const normalizedGeneratedMusic: FrontendMusic | null = generatedMusic
        ? {
            ...generatedMusic,
            author: generatedMusic.author || user?.name || "我",
            authorId: generatedMusic.authorId || user?.id || generatedMusic.authorId,
            authorAvatar: generatedMusic.authorAvatar || user?.avatar,
            visibility: generatedMusic.visibility || "private",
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

      navigate("/play");
    } catch (error: any) {
      setIsGenerating(false);
      toast.error(error.message || "生成失败，请重试");
    }
  };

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
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="sticky top-0 bg-white z-10 px-6 py-4 flex items-center border-b border-gray-200 flex-shrink-0">
        <button
          onClick={handleBack}
          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ArrowLeft className="w-6 h-6 text-gray-900" />
        </button>
        <h1 className="ml-4 text-lg font-semibold text-gray-900">详细配置</h1>
      </div>

      {/* Main Content */}
      <div className="px-6 py-6">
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

            {/* 1. 选择情绪 */}
            <div>
              {renderSectionTitle("选择情绪", selectedEmotionOption?.label)}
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

            {/* 2. 选择场景 */}
            <div>
              {renderSectionTitle("选择场景", selectedScenarioOption?.label)}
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

            {/* 3. 描述此刻心情或场景 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                描述此刻心情或场景{" "}
                <span className="text-xs text-gray-400">（可选）</span>
              </label>
              <div className="relative">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="例如：又是一个睡不着的凌晨三点..."
                  className="w-full h-32 px-4 py-3 text-base border-2 border-gray-200 rounded-2xl focus:outline-none focus:border-indigo-500 resize-none"
                  maxLength={500}
                />
                <button className="absolute right-4 bottom-4 p-2 bg-indigo-100 text-indigo-600 rounded-full hover:bg-indigo-200 transition-colors">
                  <Mic className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center justify-end mt-2">
                <p className="text-xs text-gray-500">{charCount}/500</p>
              </div>
            </div>

            {/* 4. 选择音乐风格 */}
            <div>
              {renderSectionTitle("选择音乐风格", selectedStyleOption?.label)}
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

            {/* 5. 选择乐器 */}
            <div>
              {renderSectionTitle("选择乐器", selectedInstrumentOption?.label)}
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
                        setSelectedInstrument(
                          selectedInstrument === instrument.code
                            ? null
                            : instrument.code
                        )
                      }
                      className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 border-2 rounded-xl transition-all ${
                        selectedInstrument === instrument.code
                          ? "border-rose-500 bg-rose-500 shadow-[0_8px_18px_rgba(244,63,94,0.16)] ring-1 ring-rose-200/50"
                          : "bg-white border-slate-200/80 shadow-[0_3px_10px_rgba(15,23,42,0.05)] hover:border-rose-300 hover:bg-rose-50 hover:shadow-[0_8px_18px_rgba(244,63,94,0.08)]"
                      }`}
                    >
                      <span className="text-lg">{instrument.icon}</span>
                      <span
                        className={`text-sm font-medium ${
                          selectedInstrument === instrument.code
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

            {/* 6. 选择节奏快慢 */}
            <div>
              {renderSectionTitle("选择节奏快慢", selectedTempoOption?.label)}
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
              <Sparkles className="w-16 h-16 text-indigo-600" />
            </motion.div>

            <div className="w-full max-w-xs mb-4">
              <Waveform isPlaying={true} color="bg-indigo-600" size="lg" />
            </div>

            <p className="text-lg font-medium text-gray-900 mb-2">
              正在理解你的情绪...
            </p>
            <p className="text-sm text-gray-600">��你的专属音乐</p>

            <div className="mt-6 w-48 h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-indigo-600"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 3, ease: "easeInOut" }}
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
                  创作消耗 1 个
                </span>
                <ChevronRight className={`w-3.5 h-3.5 ${
                  totalCredits < 5 ? 'text-amber-400' : 'text-indigo-400'
                }`} />
              </div>
            )}
          </div>

          <motion.button
            onClick={handleGenerate}
            disabled={totalCredits === 0}
            className={`w-full py-4 rounded-2xl font-semibold text-lg transition-all shadow-lg ${
              totalCredits === 0
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}
            whileTap={totalCredits > 0 ? { scale: 0.98 } : {}}
          >
            <span className="flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5" />
              {totalCredits === 0 ? '灵感值不足' : '生成音乐'}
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
