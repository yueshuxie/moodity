import { useNavigate } from "react-router";
import { FrontendMusic, adaptMusic } from "../config/adapters";
import { musicApi } from "../services/api";
import { Plus, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import { ParticleEffect } from "../components/ParticleEffect";
import { getEnvironmentContext } from "../data/mockEnvironment";
import { useState, useEffect } from "react";
import { usePlayer } from "../contexts/PlayerContext";
import { useAuth } from "../contexts/AuthContext";

const RECENT_CREATIONS_PAGE_SIZE = 6;
let cachedRecentCreations: FrontendMusic[] | null = null;

export function Create() {
  const navigate = useNavigate();
  const [envContext] = useState(getEnvironmentContext());
  const player = usePlayer();
  const { isAuthenticated } = useAuth();
  const [myMusicList, setMyMusicList] = useState<FrontendMusic[]>(
    () => cachedRecentCreations ?? [],
  );
  const [hasLoadedMyMusic, setHasLoadedMyMusic] = useState(
    () => cachedRecentCreations !== null,
  );
  const visibleMyMusic = myMusicList.slice(0, 5);
  const hasCreations = myMusicList.length > 0;
  const hasMoreCreations = myMusicList.length > 5;

  useEffect(() => {
    if (!isAuthenticated) {
      cachedRecentCreations = null;
      setMyMusicList([]);
      setHasLoadedMyMusic(true);
      return;
    }

    let isMounted = true;

    musicApi
      .listMusic({
        type: "my",
        sort: "latest",
        pageSize: RECENT_CREATIONS_PAGE_SIZE,
      })
      .then((result) => {
        if (!isMounted) {
          return;
        }

        const nextMusicList = result.items.map(adaptMusic);
        cachedRecentCreations = nextMusicList;
        setMyMusicList(nextMusicList);
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }

        setMyMusicList(cachedRecentCreations ?? []);
      })
      .finally(() => {
        if (isMounted) {
          setHasLoadedMyMusic(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  // Get current time display
  const now = new Date();
  const timeDisplay = now.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div
      className={`min-h-dvh flex flex-col bg-gradient-to-br ${envContext.gradient} overflow-x-hidden pb-20`}
    >
      {/* Environment Atmosphere Section */}
      <div
        className={`relative px-6 pt-12 pb-8 overflow-hidden`}
      >
        <ParticleEffect
          type={envContext.particleType}
          density={40}
        />

        <div className="relative z-10">
          {/* Weather + Scene Display */}
          <div className="flex items-center gap-3 mb-4">
            <span className="text-3xl">
              {envContext.weather.icon}
            </span>
            <div>
              <p className="text-white text-xl font-semibold">
                {envContext.scene.label}
              </p>
              <p className="text-white/70 text-sm">
                {timeDisplay}
              </p>
            </div>
          </div>

          {/* Weather Description */}
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 mb-3 border border-white/20">
            <p className="text-white/90 text-sm mb-1">
              🌡️ {envContext.weather.description}
            </p>
            <p className="text-white/80 text-xs">
              💭 {envContext.scene.mood}
            </p>
          </div>

          {/* Emotion Suggestions */}
          <div className="flex flex-wrap gap-2">
            {envContext.combinedTags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 bg-white/20 backdrop-blur-sm text-white text-xs rounded-full border border-white/30"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Create Button */}
        <motion.button
          onClick={() => navigate("/create/new")}
          className="relative z-10 mt-6 w-full bg-white/20 backdrop-blur-md border-2 border-white/40 rounded-3xl py-8 flex flex-col items-center justify-center shadow-2xl hover:bg-white/30 transition-all group"
          whileTap={{ scale: 0.98 }}
          whileHover={{ scale: 1.02 }}
        >
          <motion.div
            className="w-16 h-16 bg-white rounded-full flex items-center justify-center mb-3 shadow-lg"
            animate={{ scale: [1, 1.1, 1] }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <Plus
              className="w-10 h-10 text-indigo-600"
              strokeWidth={3}
            />
          </motion.div>
          <p className="text-white text-lg font-semibold">
            用音乐记录此刻心情
          </p>
          <p className="text-white/70 text-sm mt-1">
            一键生成专属音乐
          </p>
        </motion.button>
      </div>

      {/* Recent Creations Section - 沉浸式背景 */}
      <div className="flex-1 px-6 py-6 pb-24 relative overflow-hidden">
        {/* 背景粒子效果 */}
        <div className="absolute inset-0 opacity-30">
          <ParticleEffect
            type={envContext.particleType}
            density={20}
          />
        </div>

        {/* 内容 */}
        <div className="relative z-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white">
              最近创作
            </h2>
            {hasMoreCreations && (
              <button
                onClick={() => navigate("/profile/music/created")}
                className="flex items-center gap-1 text-sm text-white/90 hover:text-white"
              >
                查看全部
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Horizontal Scrolling Cards */}
          <div className="flex gap-4 overflow-x-auto pb-4 -mx-6 px-6 scrollbar-hide">
            {!hasLoadedMyMusic && !hasCreations && (
              <>
                {Array.from({ length: 2 }).map((_, index) => (
                  <div
                    key={`recent-creation-skeleton-${index}`}
                    className="flex-shrink-0 w-64 h-[190px] rounded-2xl bg-white/16 backdrop-blur-sm border border-white/18 animate-pulse"
                  />
                ))}
              </>
            )}

            {visibleMyMusic.map((music, index) => (
              <motion.button
                key={music.id}
                onClick={() => {
                  // 设置播放列表并跳转
                  player.setPlaylist(
                    visibleMyMusic,
                    index,
                    'create',
                    '最近创作'
                  );
                  navigate('/play');
                }}
                className="flex-shrink-0 w-64"
                whileTap={{ scale: 0.95 }}
              >
                {/* 单层卡片：音乐情绪色(75%) + 环境色(25%)混合 */}
                <div className="relative rounded-2xl shadow-lg overflow-hidden">
                  {/* 音乐本身的情绪背景 - 75%不透明，让当前环境氛围透过来 */}
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${music.emotionColor} opacity-75`}
                  />

                  {/* 内容层 - 直接显示，不需要额外的白色背景框 */}
                  <div className="relative z-10 p-4">
                    <p
                      className="w-full text-left text-white font-bold text-base mb-2 line-clamp-1 drop-shadow-md"
                      title={music.title}
                    >
                      {music.title}
                    </p>
                    <p
                      className="w-full min-h-5 text-left text-white/95 text-sm line-clamp-1 mb-3 drop-shadow-md"
                      title={music.description}
                    >
                      💭 "{music.description}"
                    </p>

                    {/* Tags */}
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {music.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="text-xs px-2.5 py-1 bg-white/30 backdrop-blur-sm text-white rounded-full border border-white/30 shadow-sm"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    {/* Duration & Date */}
                    <div className="flex items-center justify-between text-xs text-white/90 pt-2 border-t border-white/30">
                      <span className="drop-shadow-md">
                        ⏱️ {music.duration}s
                      </span>
                      <span className="drop-shadow-md">
                        📅{" "}
                        {new Date(
                          music.createdAt,
                        ).toLocaleDateString("zh-CN", {
                          month: "numeric",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.button>
            ))}

            {hasLoadedMyMusic && !hasCreations && (
              <div className="w-full py-3 text-center text-sm text-white/68">
                暂无作品
              </div>
            )}

            {hasMoreCreations && (
              <button
                onClick={() => navigate("/profile/music/created")}
                className="flex-shrink-0 w-64 h-40 bg-white/20 backdrop-blur-xl rounded-2xl flex flex-col items-center justify-center text-white hover:bg-white/30 transition-colors shadow-lg border border-white/40"
              >
                <ChevronRight className="w-8 h-8 mb-2" />
                <span className="text-sm font-medium">
                  查看更多作品
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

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
