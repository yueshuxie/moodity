import { useState, useRef, useEffect } from "react";
import { motion } from "motion/react";
import { ArrowLeft, Mic, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import {
  FrontendMusic,
  adaptMusic,
} from "../config/adapters";
import { useConfig } from "../config/ConfigContext";
import { musicApi } from "../services/api";
import { Waveform } from "../components/Waveform";
import { useNavigate } from "react-router";
import { usePlayer } from "../contexts/PlayerContext";

export function CreateForm() {
  const navigate = useNavigate();
  const { setPlaylist } = usePlayer();
  const { emotions, scenes, styles, instruments } = useConfig();
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedEmotion, setSelectedEmotion] = useState<string | null>(null);
  const [selectedScenario, setSelectedScenario] = useState<string | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [selectedInstrument, setSelectedInstrument] = useState<string | null>(null);

  // 滚动容器引用
  const emotionScrollRef = useRef<HTMLDivElement>(null);
  const scenarioScrollRef = useRef<HTMLDivElement>(null);
  const styleScrollRef = useRef<HTMLDivElement>(null);
  const instrumentScrollRef = useRef<HTMLDivElement>(null);

  // 滚动状态
  const [showEmotionLeftArrow, setShowEmotionLeftArrow] = useState(false);
  const [showEmotionRightArrow, setShowEmotionRightArrow] = useState(true);
  const [showScenarioLeftArrow, setShowScenarioLeftArrow] = useState(false);
  const [showScenarioRightArrow, setShowScenarioRightArrow] = useState(true);
  const [showStyleLeftArrow, setShowStyleLeftArrow] = useState(false);
  const [showStyleRightArrow, setShowStyleRightArrow] = useState(true);
  const [showInstrumentLeftArrow, setShowInstrumentLeftArrow] = useState(false);
  const [showInstrumentRightArrow, setShowInstrumentRightArrow] = useState(true);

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
  const scroll = (ref: React.RefObject<HTMLDivElement>, direction: "left" | "right") => {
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

    const handleEmotionScroll = () =>
      checkScroll(emotionEl, setShowEmotionLeftArrow, setShowEmotionRightArrow);
    const handleScenarioScroll = () =>
      checkScroll(scenarioEl, setShowScenarioLeftArrow, setShowScenarioRightArrow);
    const handleStyleScroll = () =>
      checkScroll(styleEl, setShowStyleLeftArrow, setShowStyleRightArrow);
    const handleInstrumentScroll = () =>
      checkScroll(instrumentEl, setShowInstrumentLeftArrow, setShowInstrumentRightArrow);

    emotionEl?.addEventListener("scroll", handleEmotionScroll);
    scenarioEl?.addEventListener("scroll", handleScenarioScroll);
    styleEl?.addEventListener("scroll", handleStyleScroll);
    instrumentEl?.addEventListener("scroll", handleInstrumentScroll);

    // 初始检查
    handleEmotionScroll();
    handleScenarioScroll();
    handleStyleScroll();
    handleInstrumentScroll();

    return () => {
      emotionEl?.removeEventListener("scroll", handleEmotionScroll);
      scenarioEl?.removeEventListener("scroll", handleScenarioScroll);
      styleEl?.removeEventListener("scroll", handleStyleScroll);
      instrumentEl?.removeEventListener("scroll", handleInstrumentScroll);
    };
  }, []);

  const handleGenerate = async () => {
    setIsGenerating(true);

    // 如果没有任何选择，使用默认参数
    const params = {
      emotion: selectedEmotion,
      scenario: selectedScenario,
      style: selectedStyle,
      instrument: selectedInstrument,
      description: input.trim(),
      // 如果都为空，使用默认参数
      useDefaults: !selectedEmotion && !selectedScenario && !selectedStyle && !selectedInstrument && !input.trim(),
      timestamp: new Date().toISOString(),
      // 模拟天气信息
      weather: "晴天",
    };

    console.log("生成音乐参数：", params);

    // Simulate AI generation
    setTimeout(() => {
      setIsGenerating(false);

      // 创建完音乐后，将最近创作的音乐设置为播放列表
      setPlaylist([], 0, "my-creations", "最近创作");

      // 跳转到播放Tab
      navigate("/play");
    }, 3000);
  };

  const charCount = input.length;
  const getEmotionButtonClass = (isSelected: boolean, colorClass: string) =>
    isSelected
      ? `${colorClass} text-white shadow-[0_14px_36px_rgba(15,23,42,0.22)] ring-1 ring-white/25 -translate-y-0.5`
      : "bg-white/92 text-gray-700 border border-slate-200/80 shadow-sm hover:bg-white hover:border-slate-300 hover:shadow-md";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="sticky top-0 bg-white z-10 px-6 py-4 flex items-center border-b border-gray-200 flex-shrink-0">
        <button
          onClick={() => navigate(-1)}
          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ArrowLeft className="w-6 h-6 text-gray-900" />
        </button>
        <h1 className="ml-4 text-lg font-semibold text-gray-900">创作音乐</h1>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto pb-24">
        {!isGenerating ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="px-6 py-6 space-y-6"
          >
            {/* 1. 选择情绪 */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                选择情绪 <span className="text-xs text-gray-400">（可选）</span>
              </h3>
              <div className="relative">
                {showEmotionLeftArrow && (
                  <button
                    onClick={() => scroll(emotionScrollRef, "left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                )}
                <div
                  ref={emotionScrollRef}
                  className="flex gap-2 overflow-x-auto scrollbar-hide"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {emotions.map((emotion) => (
                    <button
                      key={emotion.label}
                      onClick={() =>
                        setSelectedEmotion(
                          selectedEmotion === emotion.label ? null : emotion.label
                        )
                      }
                      className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ${
                        getEmotionButtonClass(selectedEmotion === emotion.label, emotion.colorClass)
                      }`}
                    >
                      {emotion.label}
                    </button>
                  ))}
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

            {/* 2. 使用场景 */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                使用场景 <span className="text-xs text-gray-400">（可选）</span>
              </h3>
              <div className="relative">
                {showScenarioLeftArrow && (
                  <button
                    onClick={() => scroll(scenarioScrollRef, "left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                )}
                <div
                  ref={scenarioScrollRef}
                  className="flex gap-2 overflow-x-auto scrollbar-hide"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {scenes.map((scenario) => (
                    <button
                      key={scenario.label}
                      onClick={() =>
                        setSelectedScenario(
                          selectedScenario === scenario.label ? null : scenario.label
                        )
                      }
                      className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 border-2 rounded-xl transition-all ${
                        selectedScenario === scenario.label
                          ? "border-indigo-500 bg-indigo-500 shadow-md scale-105"
                          : "bg-white border-gray-200 hover:border-indigo-300 hover:bg-indigo-50"
                      }`}
                    >
                      <span className="text-lg">{scenario.icon}</span>
                      <span className={`text-sm font-medium ${selectedScenario === scenario.label ? "text-white" : "text-gray-700"}`}>
                        {scenario.label}
                      </span>
                    </button>
                  ))}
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
                描述此刻心情或场景 <span className="text-xs text-gray-400">（可选）</span>
              </label>
              <div className="relative">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="例如：又是一个睡不着的凌晨三点..."
                  className="w-full h-32 px-4 py-3 text-base border-2 border-gray-200 rounded-2xl focus:outline-none focus:border-indigo-500 resize-none"
                  maxLength={1000}
                />
                <button className="absolute right-4 bottom-4 p-2 bg-indigo-100 text-indigo-600 rounded-full hover:bg-indigo-200 transition-colors">
                  <Mic className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center justify-end mt-2">
                <p className="text-xs text-gray-500">{charCount}/1000</p>
              </div>
            </div>

            {/* 4. 选择音乐风格 */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                选择音乐风格 <span className="text-xs text-gray-400">（可选）</span>
              </h3>
              <div className="relative">
                {showStyleLeftArrow && (
                  <button
                    onClick={() => scroll(styleScrollRef, "left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                )}
                <div
                  ref={styleScrollRef}
                  className="flex gap-2 overflow-x-auto scrollbar-hide"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {styles.map((style) => (
                    <button
                      key={style.label}
                      onClick={() =>
                        setSelectedStyle(
                          selectedStyle === style.label ? null : style.label
                        )
                      }
                      className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 border-2 rounded-xl transition-all ${
                        selectedStyle === style.label
                          ? "border-purple-500 bg-purple-500 shadow-md scale-105"
                          : "bg-white border-gray-200 hover:border-purple-300 hover:bg-purple-50"
                      }`}
                    >
                      <span className="text-lg">{style.icon}</span>
                      <span className={`text-sm font-medium ${selectedStyle === style.label ? "text-white" : "text-gray-700"}`}>
                        {style.label}
                      </span>
                    </button>
                  ))}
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
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                选择乐器 <span className="text-xs text-gray-400">（可选）</span>
              </h3>
              <div className="relative">
                {showInstrumentLeftArrow && (
                  <button
                    onClick={() => scroll(instrumentScrollRef, "left")}
                    className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50"
                  >
                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                  </button>
                )}
                <div
                  ref={instrumentScrollRef}
                  className="flex gap-2 overflow-x-auto scrollbar-hide"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {instruments.map((instrument) => (
                    <button
                      key={instrument.label}
                      onClick={() =>
                        setSelectedInstrument(
                          selectedInstrument === instrument.label ? null : instrument.label
                        )
                      }
                      className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 border-2 rounded-xl transition-all ${
                        selectedInstrument === instrument.label
                          ? "border-rose-500 bg-rose-500 shadow-md scale-105"
                          : "bg-white border-gray-200 hover:border-rose-300 hover:bg-rose-50"
                      }`}
                    >
                      <span className="text-lg">{instrument.icon}</span>
                      <span className={`text-sm font-medium ${selectedInstrument === instrument.label ? "text-white" : "text-gray-700"}`}>
                        {instrument.label}
                      </span>
                    </button>
                  ))}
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

            {/* 提示文字 */}
            <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
              <p className="text-xs text-blue-900">
                💡 <span className="font-medium">智能创作提示</span>
                <br />
                所有选项均为可选。如果不选择任何内容，AI将根据当前时间、天气等环境因素，为您自动生成独特的音乐作品。
              </p>
            </div>
          </motion.div>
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
            <p className="text-sm text-gray-600">生成你的专属音乐</p>

            <div className="mt-6 relative w-48 h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-indigo-500/15 via-indigo-600 to-indigo-500/15"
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
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 safe-bottom flex-shrink-0">
          <motion.button
            onClick={handleGenerate}
            className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-semibold text-lg hover:bg-indigo-700 transition-colors shadow-lg"
            whileTap={{ scale: 0.98 }}
          >
            <span className="flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5" />
              生成音乐
            </span>
          </motion.button>
        </div>
      )}

      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </div>
  );
}
