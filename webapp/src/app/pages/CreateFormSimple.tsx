import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowLeft, Mic, Sparkles, ChevronRight, Gift } from "lucide-react";
import { FrontendMusic } from "../config/adapters";
import { useConfig } from "../config/ConfigContext";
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
  createMusicAndWaitForCompletion,
  extractRequestedDurationSeconds,
  fetchRecentMyMusicForGenerationFallback,
} from "../services/musicGeneration";

const DEFAULT_LONG_SONG_DURATION_SECONDS = 180;

interface AdvancedDraft {
  input: string;
  emotion: string | null;
  scenario: string | null;
  style: string | null;
  instrument: string | null;
  tempo: string | null;
}

export function CreateFormSimple() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setPlaylist } = usePlayer();
  const { isAuthenticated, user } = useAuth();
  const { moodScenes } = useConfig();
  const { credits, spendCredits } = useCredits();
  const [, setShowInsufficientCredits] = useAtom(showInsufficientCreditsAtom);
  const [showLoginDialog, setShowLoginDialog] = useState(false);

  const advancedState = location.state as
    | {
        presetId?: string | null;
        isCustomized?: boolean;
        customConfig?: AdvancedDraft | null;
      }
    | undefined;

  // 从 location.state 获取预设场景（如果从详细页面返回）
  const initialPresetCode = advancedState?.presetId || null;
  const initialCustomConfig =
    advancedState?.isCustomized && advancedState.customConfig
      ? advancedState.customConfig
      : null;

  const [selectedPreset, setSelectedPreset] = useState<string | null>(initialPresetCode);
  const [customConfig, setCustomConfig] = useState<AdvancedDraft | null>(initialCustomConfig);
  const [input, setInput] = useState(initialCustomConfig?.input ?? "");
  const [isGenerating, setIsGenerating] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  const totalCredits = credits?.totalCredits ?? 0;

  // 获取当前选择的预设场景
  const currentPreset = selectedPreset
    ? moodScenes.find((p) => p.code === selectedPreset)
    : null;
  const isCustomized = customConfig !== null;

  // 页面背景渐变色（带过渡效果）
  const pageGradient = currentPreset
    ? currentPreset.gradientClass
    : "from-gray-100 via-gray-50 to-white";

  const handleGenerate = async () => {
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

    setIsGenerating(true);

    try {
      // Build generation request based on selected preset or free text
      const prompt = input.trim() || customConfig?.input?.trim() || currentPreset?.description || "自动生成";
      const requestedDuration =
        extractRequestedDurationSeconds(prompt) ||
        currentPreset?.defaults.duration ||
        DEFAULT_LONG_SONG_DURATION_SECONDS;

      const emotionTag = customConfig?.emotion || currentPreset?.defaults.emotion;
      const scenePreset = customConfig?.scenario || currentPreset?.defaults.scene;

      const advancedConfig =
        customConfig || currentPreset
          ? {
              style: customConfig?.style || currentPreset?.defaults.style,
              instruments:
                customConfig?.instrument
                  ? [customConfig.instrument]
                  : currentPreset?.defaults.instrument
                    ? [currentPreset.defaults.instrument]
                    : undefined,
              tempo: customConfig?.tempo || currentPreset?.defaults.tempo,
              duration: requestedDuration,
            }
          : undefined;

      console.log("生成音乐参数：", {
        moodSceneCode: selectedPreset,
        prompt,
        emotionTag,
        scenePreset,
        advancedConfig,
      });

      // Call real API to create generation job
      const generatedMusic = await createMusicAndWaitForCompletion({
        prompt,
        moodSceneId: selectedPreset || undefined,
        emotionTag,
        scenePreset,
        advancedConfig,
      });

      // 消耗灵感值
      await spendCredits(1, "创作音乐");

      const normalizedGeneratedMusic: FrontendMusic | null = generatedMusic
        ? {
            ...generatedMusic,
            author: generatedMusic.author || user?.name || "我",
            authorId: generatedMusic.authorId || user?.id || generatedMusic.authorId,
            authorAvatar: generatedMusic.authorAvatar || user?.avatar,
            visibility: generatedMusic.visibility || "private",
            moodSceneId: generatedMusic.moodSceneId || selectedPreset || undefined,
            scenePreset: generatedMusic.scenePreset || selectedPreset || undefined,
            sceneLabel:
              generatedMusic.sceneLabel || currentPreset?.name || generatedMusic.sceneLabel,
            emotionType: generatedMusic.emotionType || currentPreset?.defaults.emotion,
            emotionLabel:
              generatedMusic.emotionLabel ||
              currentPreset?.defaults.emotion ||
              currentPreset?.name ||
              undefined,
            tags:
              generatedMusic.tags.length > 0
                ? generatedMusic.tags
                : Array.from(
                    new Set(
                      [
                        currentPreset?.defaults.emotion,
                        currentPreset?.name,
                      ].filter(Boolean) as string[]
                    )
                  ),
            emotionColor: generatedMusic.emotionColor || currentPreset?.gradientClass,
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

      // 跳转到播放Tab
      navigate("/play");
    } catch (error: any) {
      console.error("音乐生成失败：", error);
      setIsGenerating(false);
      toast.error(error.message || "生成失败，请重试");
    }
  };

  const handleAdvanced = () => {
    // 跳转到详细配置页面，传递当前选择的预设场景
    navigate("/create/advanced", {
      replace: true,
      state: {
        presetId: selectedPreset,
        isCustomized,
        customConfig,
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
          ? `min-h-screen pb-20 bg-gradient-to-br ${pageGradient}`
          : "min-h-screen bg-gray-50"
      }
    >
      {/* Header */}
      <div
        className={`sticky top-0 z-10 px-6 py-4 flex items-center flex-shrink-0 ${
          isGenerating
            ? "bg-black/10 backdrop-blur-md border-b border-white/10"
            : "bg-white border-b border-gray-200"
        }`}
      >
        <button
          onClick={() => navigate(-1)}
          className={`p-2 rounded-full transition-colors ${
            isGenerating ? "hover:bg-white/10" : "hover:bg-gray-100"
          }`}
        >
          <ArrowLeft
            className={`w-6 h-6 ${
              isGenerating ? "text-white" : "text-gray-900"
            }`}
          />
        </button>
        <h1
          className={`ml-4 text-lg font-semibold ${
            isGenerating ? "text-white" : "text-gray-900"
          }`}
        >
          创作音乐
        </h1>
      </div>

      {/* Main Content */}
      <div className={`px-6 py-6 ${isGenerating ? "min-h-[calc(100dvh-72px)]" : ""}`}>
        {!isGenerating ? (
          <div className="space-y-6">
            {/* 1. 预设情绪场景选择 */}
            <div>
              {/* 标题栏 - 添加自定义按钮 */}
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-900">
                  选择情绪场景
                </h3>
                <button
                  onClick={handleAdvanced}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-all ${
                    isCustomized
                      ? `bg-gradient-to-r ${currentPreset?.cardGradientClass || "from-indigo-500 via-purple-500 to-pink-500"} text-white shadow-[0_10px_28px_rgba(79,70,229,0.20)]`
                      : "bg-white/90 text-slate-600 border border-slate-200/80 hover:bg-white hover:border-slate-300"
                  }`}
                >
                  <span>⚙️</span>
                  <span>自定义</span>
                </button>
              </div>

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
            </div>

            {/* 2. 描述此刻心情或场景 */}
            <div>
              <label className="block text-sm font-medium text-gray-900 mb-2">
                描述此刻心情或场景{" "}
                <span className="text-xs text-gray-500">（可选）</span>
              </label>
              <div className="relative">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="例如：又是一个睡不着的凌晨三点..."
                  className="w-full h-32 px-4 py-3 text-base border-2 border-gray-300 rounded-2xl focus:outline-none focus:border-indigo-500 resize-none bg-white/90 backdrop-blur-sm"
                  maxLength={500}
                />
                <button className="absolute right-4 bottom-4 p-2 bg-indigo-100 text-indigo-600 rounded-full hover:bg-indigo-200 transition-colors">
                  <Mic className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center justify-end mt-2">
                <p className="text-xs text-gray-600">{charCount}/500</p>
              </div>
            </div>

            {/* 提示文字 */}
            <div className="bg-white/90 backdrop-blur-sm rounded-xl p-4 border border-gray-200">
              <p className="text-xs text-gray-800">
                💡 <span className="font-medium">智能创作提示</span>
                <br />
                选择一个情绪场景，AI 将动配置最适合的音乐风格、乐器和节奏。如果不选择任何内容，AI
                将根据当前时间、天气等环境因素为您自动生成。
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
              <Sparkles className="w-16 h-16 text-white drop-shadow-lg" />
            </motion.div>

            <div className="w-full max-w-xs mb-4">
              <Waveform isPlaying={true} color="bg-white" size="lg" />
            </div>

            <p className="text-lg font-medium text-white mb-2 drop-shadow-md">
              正在理解你的情绪...
            </p>
            <p className="text-sm text-white/90 drop-shadow-md">
              生成你的专属音乐
            </p>

            <div className="mt-6 w-48 h-1.5 bg-white/30 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-white"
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
