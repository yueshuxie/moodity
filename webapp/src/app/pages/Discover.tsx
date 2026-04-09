import { useState, useEffect, useCallback } from "react";
import { MusicCard } from "../components/MusicCard";
import { FrontendMusic, adaptMusic } from "../config/adapters";
import { musicApi, socialApi } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { motion, AnimatePresence } from "motion/react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useNavigate } from "react-router";
import { usePlayer } from "../contexts/PlayerContext";

// 情绪分类数据
const emotionCategories = [
  { id: "all", label: "全部", icon: "🎵", color: "bg-gray-400", tags: [] },
  { id: "happy", label: "快乐", icon: "😊", color: "bg-yellow-400", tags: ["快乐", "欢乐", "兴奋"] },
  { id: "calm", label: "平静", icon: "😌", color: "bg-blue-400", tags: ["平静", "放松", "治愈"] },
  { id: "sad", label: "伤感", icon: "😢", color: "bg-indigo-400", tags: ["伤感", "思念", "孤独"] },
  { id: "energetic", label: "活力", icon: "💪", color: "bg-orange-400", tags: ["活力", "振奋", "动力"] },
  { id: "lonely", label: "孤单", icon: "💔", color: "bg-purple-400", tags: ["孤单", "失眠", "深夜"] },
  { id: "romantic", label: "浪漫", icon: "💕", color: "bg-pink-400", tags: ["浪漫", "温暖", "温馨"] },
];

// 场景分类数据
const sceneCategories = [
  { id: "night", label: "深夜", icon: "🌙", tags: ["深夜", "失眠", "凌晨"] },
  { id: "rain", label: "雨天", icon: "🌧️", tags: ["雨天", "下雨", "阴天"] },
  { id: "commute", label: "通勤", icon: "🚗", tags: ["通勤", "路上", "开车"] },
  { id: "work", label: "工作", icon: "💼", tags: ["工作", "加班", "学习"] },
  { id: "relax", label: "放松", icon: "🛋️", tags: ["放松", "休息", "周末"] },
  { id: "exercise", label: "运动", icon: "🏃", tags: ["运动", "跑步", "健身"] },
];

const tabThemes = {
  resonance: "bg-gradient-to-r from-fuchsia-500 via-violet-500 to-indigo-500 shadow-[0_10px_24px_rgba(109,40,217,0.28)]",
  hot: "bg-gradient-to-r from-orange-400 via-rose-500 to-pink-500 shadow-[0_10px_24px_rgba(244,63,94,0.24)]",
  new: "bg-gradient-to-r from-emerald-400 via-cyan-500 to-sky-500 shadow-[0_10px_24px_rgba(6,182,212,0.22)]",
} as const;

const discoverMusicCache: Record<"resonance" | "hot" | "new", FrontendMusic[] | null> = {
  resonance: null,
  hot: null,
  new: null,
};

export function Discover() {
  const [activeTab, setActiveTab] = useState<"resonance" | "hot" | "new">("resonance");
  const [musicList, setMusicList] = useState<FrontendMusic[]>(() => discoverMusicCache.resonance ?? []);
  const [isLoading, setIsLoading] = useState(() => !discoverMusicCache.resonance);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEmotion, setSelectedEmotion] = useState("all");
  const [selectedScene, setSelectedScene] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);
  const navigate = useNavigate();
  const player = usePlayer();
  const { isAuthenticated, refreshUser } = useAuth();

  // Fetch discover music with per-tab cache.
  const fetchMusic = useCallback(async (tab: "resonance" | "hot" | "new") => {
    const hasCache = Boolean(discoverMusicCache[tab]);
    if (!hasCache) {
      setIsLoading(true);
    }
    try {
      const response = await musicApi.listMusic({
        type: 'discover',
        sort:
          tab === "hot"
            ? "hot"
            : tab === "new"
              ? "latest"
              : "resonance",
      });
      const adapted = response.items.map(m => adaptMusic(m));
      discoverMusicCache[tab] = adapted;
      setMusicList(adapted);
    } catch (error) {
      console.error('Failed to fetch discover music:', error);
      if (!hasCache) {
        setMusicList([]);
      }
    } finally {
      if (!hasCache) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const cached = discoverMusicCache[activeTab];
    if (cached) {
      setMusicList(cached);
      setIsLoading(false);
      return;
    }

    void fetchMusic(activeTab);
  }, [activeTab, fetchMusic]);

  // 获取所有标签（标签云）
  const allTags = Array.from(
    new Set(musicList.flatMap((music) => music.tags))
  ).slice(0, 20); // 只显示前20个热门标签

  const handleResonance = async (id: string) => {
    const target = musicList.find((music) => music.id === id);
    if (!target) return;

    try {
      if (target.isResonated) {
        await socialApi.removeResonance(id);
      } else {
        await socialApi.createResonance(id);
      }

      setMusicList((prev) =>
        prev.map((music) =>
          music.id === id
            ? {
                ...music,
                isResonated: !music.isResonated,
                resonanceCount: music.isResonated
                  ? Math.max(0, music.resonanceCount - 1)
                  : music.resonanceCount + 1,
              }
            : music
        )
      );
      discoverMusicCache[activeTab] = (discoverMusicCache[activeTab] ?? musicList).map((music) =>
        music.id === id
          ? {
              ...music,
              isResonated: !music.isResonated,
              resonanceCount: music.isResonated
                ? Math.max(0, music.resonanceCount - 1)
                : music.resonanceCount + 1,
            }
          : music
      );
    } catch (error) {
      console.error("Failed to update resonance:", error);
    }
  };

  const handleFavorite = async (id: string) => {
    const target = musicList.find((music) => music.id === id);
    if (!target) return;

    try {
      if (target.isFavorited) {
        await socialApi.removeFavorite(id);
      } else {
        await socialApi.createFavorite(id);
      }

      setMusicList((prev) =>
        prev.map((music) =>
          music.id === id
            ? { ...music, isFavorited: !music.isFavorited }
            : music
        )
      );
      discoverMusicCache[activeTab] = (discoverMusicCache[activeTab] ?? musicList).map((music) =>
        music.id === id
          ? { ...music, isFavorited: !music.isFavorited }
          : music
      );
      void refreshUser();
    } catch (error) {
      console.error("Failed to update favorite:", error);
    }
  };

  const getDisplayList = () => {
    let list = [...musicList];

    // 情绪分类筛选
    if (selectedEmotion !== "all") {
      const category = emotionCategories.find(c => c.id === selectedEmotion);
      if (category && category.tags) {
        list = list.filter((music) =>
          music.tags.some((tag) => category.tags!.includes(tag))
        );
      }
    }

    // 场景筛选
    if (selectedScene) {
      const scene = sceneCategories.find(s => s.id === selectedScene);
      if (scene && scene.tags) {
        list = list.filter((music) =>
          music.tags.some((tag) => scene.tags!.includes(tag))
        );
      }
    }

    // 标签筛选
    if (selectedTags.length > 0) {
      list = list.filter((music) =>
        selectedTags.some((tag) => music.tags.includes(tag))
      );
    }

    if (searchQuery) {
      list = list.filter(
        (music) =>
          music.title.includes(searchQuery) ||
          (music.description || '').includes(searchQuery) ||
          music.tags.some((tag) => tag.includes(searchQuery))
      );
    }

    return list;
  };

  const handleTagClick = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleResetFilters = () => {
    setSelectedEmotion("all");
    setSelectedScene(null);
    setSelectedTags([]);
  };

  const handleApplyFilters = () => {
    setShowFilterDrawer(false);
  };

  const displayList = getDisplayList();

  const tabs = [
    { key: "resonance", label: "共鸣" },
    { key: "hot", label: "热门" },
    { key: "new", label: "最新" },
  ] as const;

  const hasActiveFilters = selectedEmotion !== "all" || selectedScene || selectedTags.length > 0;

  return (
    <div className="min-h-dvh bg-gray-50 pb-20 overflow-x-hidden">
      {/* Header - Search Bar & Tabs */}
      <div className="sticky top-0 bg-white z-20 shadow-sm">
        <div className="px-6 pt-6 pb-4">
          {/* Search Bar */}
          <div className="flex gap-2 mb-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索音乐、情绪、标签..."
                className="w-full pl-10 pr-4 py-3 bg-gray-100 border-0 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              onClick={() => setShowFilterDrawer(true)}
              className={`relative w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                hasActiveFilters
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <SlidersHorizontal className="w-5 h-5" />
              {hasActiveFilters && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  {(selectedEmotion !== "all" ? 1 : 0) + (selectedScene ? 1 : 0) + selectedTags.length}
                </span>
              )}
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-2">
            {tabs.map((tab) => (
              <motion.button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                whileTap={{ scale: 0.98 }}
                className={`relative flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-all duration-200 ${
                  activeTab === tab.key
                    ? `${tabThemes[tab.key]} text-white`
                    : "bg-white/80 text-gray-700 border border-gray-200/80 hover:bg-white hover:border-gray-300"
                }`}
              >
                <span className="relative z-10">{tab.label}</span>
                {activeTab === tab.key && (
                  <span className="absolute inset-0 rounded-xl bg-white/10" />
                )}
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Filters Display */}
      {hasActiveFilters && (
        <div className="px-6 py-3 bg-white border-b border-gray-200">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-gray-500">筛选：</span>
            {selectedEmotion !== "all" && (
              <span className="px-2 py-1 bg-indigo-100 text-indigo-700 text-xs rounded-full flex items-center gap-1">
                {emotionCategories.find(c => c.id === selectedEmotion)?.label}
                <X
                  className="w-3 h-3 cursor-pointer"
                  onClick={() => setSelectedEmotion("all")}
                />
              </span>
            )}
            {selectedScene && (
              <span className="px-2 py-1 bg-indigo-100 text-indigo-700 text-xs rounded-full flex items-center gap-1">
                {sceneCategories.find(s => s.id === selectedScene)?.label}
                <X
                  className="w-3 h-3 cursor-pointer"
                  onClick={() => setSelectedScene(null)}
                />
              </span>
            )}
            {selectedTags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-1 bg-indigo-100 text-indigo-700 text-xs rounded-full flex items-center gap-1"
              >
                #{tag}
                <X
                  className="w-3 h-3 cursor-pointer"
                  onClick={() => setSelectedTags(prev => prev.filter(t => t !== tag))}
                />
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="px-6 py-4 space-y-4">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-gray-500">加载中...</p>
          </div>
        ) : (
          <>
            {activeTab === "resonance" && !hasActiveFilters && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <p className="text-sm text-gray-600 mb-4">
                  和你有相同心情的人正在听...
                </p>
              </motion.div>
            )}

            {activeTab === "hot" && !hasActiveFilters && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <p className="text-sm text-gray-600 mb-4">
                  最受欢迎的情绪音乐
                </p>
              </motion.div>
            )}

            {activeTab === "new" && !hasActiveFilters && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <p className="text-sm text-gray-600 mb-4">
                  最新创作的音乐
                </p>
              </motion.div>
            )}

            {/* Music List */}
            {displayList.length > 0 ? (
              <div className="space-y-4 pb-4">
                {displayList.map((music, index) => (
                  <MusicCard
                    key={music.id}
                    music={music}
                    onResonance={handleResonance}
                    onFavorite={handleFavorite}
                    onClick={() => {
                      // 设置播放列表并跳转
                      const filterDesc = hasActiveFilters
                        ? ` - ${selectedEmotion !== 'all' ? emotionCategories.find(c => c.id === selectedEmotion)?.label : ''}${selectedScene ? ' - ' + sceneCategories.find(s => s.id === selectedScene)?.label : ''}${selectedTags.length > 0 ? ' - 已筛选' : ''}`
                        : '';

                      player.setPlaylist(
                        displayList,
                        index,
                        'discover',
                        `发现 - ${activeTab === 'hot' ? '热门' : activeTab === 'new' ? '最新' : '共鸣'}${filterDesc}`
                      );
                      navigate('/play');
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12">
                <Search className="w-16 h-16 text-gray-300 mb-4" />
                <p className="text-gray-500">没有找到相关音乐</p>
                <button
                  onClick={handleResetFilters}
                  className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700"
                >
                  清除筛选条件
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Filter Drawer */}
      <AnimatePresence>
        {showFilterDrawer && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowFilterDrawer(false)}
              className="fixed inset-0 bg-black/50 z-40"
            />

            {/* Drawer */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 bg-white rounded-t-3xl z-50 max-h-[80vh] overflow-y-auto"
            >
              <div className="sticky top-0 bg-white px-6 py-4 border-b border-gray-200 rounded-t-3xl">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-900">筛选</h2>
                  <button
                    onClick={() => setShowFilterDrawer(false)}
                    className="p-2 hover:bg-gray-100 rounded-full"
                  >
                    <X className="w-5 h-5 text-gray-500" />
                  </button>
                </div>
              </div>

              <div className="px-6 py-4 space-y-6">
                {/* Emotion Category */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">情绪分类</h3>
                  <div className="flex flex-wrap gap-2">
                    {emotionCategories.map((category) => (
                      <button
                        key={category.id}
                        onClick={() => setSelectedEmotion(category.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                          selectedEmotion === category.id
                            ? `${category.color} text-white shadow-sm`
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        <span className="mr-1 text-sm">{category.icon}</span>
                        {category.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scene Category */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">场景分类</h3>
                  <div className="flex flex-wrap gap-2">
                    {sceneCategories.map((scene) => (
                      <button
                        key={scene.id}
                        onClick={() => setSelectedScene(selectedScene === scene.id ? null : scene.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs transition-all ${
                          selectedScene === scene.id
                            ? "bg-indigo-400 text-white shadow-sm"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        <span className="mr-1 text-sm">{scene.icon}</span>
                        {scene.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Hot Tags */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3">热门标签</h3>
                  <div className="flex flex-wrap gap-2">
                    {allTags.map((tag) => (
                      <button
                        key={tag}
                        onClick={() => handleTagClick(tag)}
                        className={`px-2.5 py-1 rounded-full text-xs transition-all ${
                          selectedTags.includes(tag)
                            ? "bg-indigo-400 text-white shadow-sm"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 flex gap-3">
                <button
                  onClick={handleResetFilters}
                  className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200"
                >
                  清除全部
                </button>
                <button
                  onClick={handleApplyFilters}
                  className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700"
                >
                  确定
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Hide scrollbar */}
      <style>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}
