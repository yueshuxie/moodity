import { useState, useEffect, useRef } from "react";
import {
  FrontendMusic,
  adaptMusic,
  resolveMusicGradientClass,
  resolveMusicParticleType,
  resolveMusicGradientStyle,
} from "../config/adapters";
import { musicApi, socialApi, RecentResonator, ApiError } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { usePlayer } from "../contexts/PlayerContext";
import { Waveform } from "../components/Waveform";
import { ParticleEffect } from "../components/ParticleEffect";
import { Play as PlayIcon, Heart, Star, Share2, ChevronUp, ChevronDown, Headphones } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate } from "react-router";
import { ShareModal } from "../components/ShareModal";
import { ShareCardModal } from "../components/ShareCardModal";
import { FollowButton } from "../components/FollowButton";
import { UserAvatar } from "../components/UserAvatar";
import { formatPlayCount } from "../utils/metrics";

function truncateDisplayText(value: string | undefined | null, maxLength: number) {
  const text = (value || "").trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}

export function Play() {
  const {
    currentFrontendMusic: currentMusic,
    playlist,
    currentIndex,
    playlistSource,
    playlistTitle,
    isPlaying,
    setPlaylist,
    playNext,
    playPrevious,
    togglePlayback,
    updateFrontendMusicInPlaylist: updateMusicInPlaylist,
  } = usePlayer();

  const { user, refreshUser } = useAuth();
  const currentUserId = user?.id;
  const shouldShowPlayCount = (currentMusic?.playCount ?? 0) > 0;
  const isPublicMusic = currentMusic?.visibility === "public";
  const canLoadRecentResonators =
    isPublicMusic && (currentMusic?.resonanceCount ?? 0) > 0;

  const [isLoadingDiscover, setIsLoadingDiscover] = useState(false);
  const [showResonanceList, setShowResonanceList] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [recentResonators, setRecentResonators] = useState<RecentResonator[]>([]);
  const [resonancePending, setResonancePending] = useState(false);
  const [favoritePending, setFavoritePending] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);
  const navigate = useNavigate();

  const toggleControls = () => {
    setControlsVisible((visible) => !visible);
  };

  const stopPropagation = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  // 如果没有播放列表，从API加载默认推荐
  useEffect(() => {
    if (playlist.length === 0) {
      setIsLoadingDiscover(true);
      musicApi.listMusic({ type: 'discover', sort: 'hot' })
        .then((response) => {
          const frontendMusicList: FrontendMusic[] = response.items.map((item) => adaptMusic(item));
          if (frontendMusicList.length > 0) {
            setPlaylist(frontendMusicList, 0, 'default', '为你推荐', false);
          }
        })
        .catch((error) => {
          console.error('Failed to load discover music:', error);
        })
        .finally(() => {
          setIsLoadingDiscover(false);
        });
    }
  }, []);

  useEffect(() => {
    if (
      playlistSource !== 'create' ||
      playlist.length > 1 ||
      !currentMusic?.id
    ) {
      return;
    }

    let cancelled = false;

    const refreshCreatePlaylist = async () => {
      try {
        const response = await musicApi.listMusic({
          type: 'my',
          sort: 'latest',
          pageSize: 20,
        });

        if (cancelled) {
          return;
        }

        const items = response.items.map((item) => adaptMusic(item));
        if (items.length === 0) {
          return;
        }

        const currentIndex = items.findIndex((item) => item.id === currentMusic.id);
        const playlistTitle = playlistTitle || '最近创作';
        setPlaylist(
          items,
          currentIndex >= 0 ? currentIndex : 0,
          'create',
          playlistTitle,
          isPlaying,
        );
      } catch (error) {
        console.error("Failed to refresh create playlist:", error);
      }
    };

    refreshCreatePlaylist();

    return () => {
      cancelled = true;
    };
  }, [playlistSource, playlist.length, currentMusic?.id, playlistTitle, isPlaying, setPlaylist]);

  // 音乐切换时重置状态
  useEffect(() => {
    setShowResonanceList(false);
  }, [currentIndex]);

  useEffect(() => {
    let cancelled = false;

    const loadRecentResonators = async () => {
      if (!currentMusic?.id || !canLoadRecentResonators) {
        setRecentResonators([]);
        return;
      }

      try {
        const response = await socialApi.getRecentResonators(currentMusic.id, 6);
        if (!cancelled) {
          setRecentResonators(response.items);
        }
      } catch (error) {
        console.error("Failed to load recent resonators:", error);
        if (!cancelled) {
          setRecentResonators([]);
        }
      }
    };

    void loadRecentResonators();

    return () => {
      cancelled = true;
    };
  }, [canLoadRecentResonators, currentMusic?.id]);

  // Touch swipe handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const touchEndY = e.changedTouches[0].clientY;
    const diff = touchStartY.current - touchEndY;

    // Swipe threshold
    if (Math.abs(diff) > 50) {
      if (diff > 0) {
        // Swiped up - next song
        playNext();
      } else {
        // Swiped down - previous song
        playPrevious();
      }
    }
  };

  const handleResonance = async () => {
    if (!currentMusic) return;
    if (!user) {
      navigate('/login');
      return;
    }
    if (resonancePending) return;

    const wasResonated = currentMusic.isResonated;
    setResonancePending(true);

    try {
      if (wasResonated) {
        await socialApi.removeResonance(currentMusic.id);
      } else {
        await socialApi.createResonance(currentMusic.id);
      }

      updateMusicInPlaylist(currentMusic.id, {
        isResonated: !wasResonated,
        resonanceCount: wasResonated
          ? Math.max(0, currentMusic.resonanceCount - 1)
          : currentMusic.resonanceCount + 1,
      });

      if (!isPublicMusic) {
        setRecentResonators([]);
      } else if (currentMusic.isResonated) {
        setRecentResonators((items) => items.filter((item) => item.id !== currentUserId));
      } else if (currentUserId && user) {
        setRecentResonators((items) => [
          {
            id: currentUserId,
            name: user.name,
            avatar: user.avatar ?? null,
            resonatedAt: new Date().toISOString(),
          },
          ...items.filter((item) => item.id !== currentUserId),
        ].slice(0, 6));
      }
    } catch (error) {
      console.error("Failed to update resonance:", error);
      if (error instanceof ApiError) {
        if (error.statusCode === 404 && wasResonated) {
          updateMusicInPlaylist(currentMusic.id, {
            isResonated: false,
          });
          if (isPublicMusic) {
            setRecentResonators((items) => items.filter((item) => item.id !== currentUserId));
          } else {
            setRecentResonators([]);
          }
        }

        if (error.statusCode === 400 && !wasResonated) {
          updateMusicInPlaylist(currentMusic.id, {
            isResonated: true,
          });
          if (isPublicMusic && currentUserId && user) {
            setRecentResonators((items) => [
              {
                id: currentUserId,
                name: user.name,
                avatar: user.avatar ?? null,
                resonatedAt: new Date().toISOString(),
              },
              ...items.filter((item) => item.id !== currentUserId),
            ].slice(0, 6));
          }
        }
      }
      return;
    } finally {
      setResonancePending(false);
    }

    // Show resonance list when user resonates
    if (!wasResonated && isPublicMusic) {
      setShowResonanceList(true);
      setTimeout(() => setShowResonanceList(false), 5000);
    }
  };

  const handleFavorite = async () => {
    if (!currentMusic) return;
    if (!user) {
      navigate('/login');
      return;
    }
    if (favoritePending) return;

    const wasFavorited = currentMusic.isFavorited;
    setFavoritePending(true);

    try {
      if (wasFavorited) {
        await socialApi.removeFavorite(currentMusic.id);
      } else {
        await socialApi.createFavorite(currentMusic.id);
      }

      updateMusicInPlaylist(currentMusic.id, {
        isFavorited: !wasFavorited,
      });
      void refreshUser();
    } catch (error) {
      console.error("Failed to update favorite:", error);

      if (error instanceof ApiError) {
        if (error.statusCode === 404 && wasFavorited) {
          updateMusicInPlaylist(currentMusic.id, { isFavorited: false });
        }

        if (error.statusCode === 400 && !wasFavorited) {
          updateMusicInPlaylist(currentMusic.id, { isFavorited: true });
        }
      }
    } finally {
      setFavoritePending(false);
    }
  };

  const backgroundClass = currentMusic
    ? currentMusic.emotionColor ||
      resolveMusicGradientClass({
        moodSceneId: currentMusic.moodSceneId,
        emotionType: currentMusic.emotionType,
        themeConfig: currentMusic.themeConfig,
        tags: currentMusic.tags,
      })
    : "from-gray-700 via-gray-600 to-gray-500";
  const backgroundStyle = currentMusic
    ? resolveMusicGradientStyle({
        emotionColor: currentMusic.emotionColor,
        moodSceneId: currentMusic.moodSceneId,
        emotionType: currentMusic.emotionType,
        themeConfig: currentMusic.themeConfig,
        tags: currentMusic.tags,
      })
    : {};
  const particleType = currentMusic ? resolveMusicParticleType(currentMusic) : "bubbles";

  // 如果正在加载且没有音乐，显示加载中
  if (isLoadingDiscover && !currentMusic) {
    return (
      <div className="fixed inset-0 bg-white flex items-center justify-center">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 border-4 border-gray-200 border-t-indigo-500 rounded-full animate-spin" />
          <p className="text-gray-600 text-sm">加载中...</p>
        </div>
      </div>
    );
  }

  // 如果没有音乐，引导用户去创作
  if (!currentMusic) {
    return (
      <div className="fixed inset-0 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center">
        <ParticleEffect type="bubbles" density={20} />
        <div className="relative z-10 text-center px-8">
          <div className="text-6xl mb-6">🎵</div>
          <h2 className="text-2xl font-bold text-white mb-3">还没有音乐</h2>
          <p className="text-white/80 text-base mb-8">成为第一个用心情创作音乐的人吧</p>
          <button
            onClick={() => navigate('/create')}
            className="px-8 py-3 bg-white text-indigo-600 font-semibold rounded-full shadow-lg hover:bg-white/90 transition-all active:scale-95"
          >
            开始创作
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 overflow-hidden bg-white"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={toggleControls}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={currentMusic.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="relative w-full h-full"
        >
          {/* Background Gradient */}
          <div
            className={`absolute inset-0 bg-gradient-to-br ${backgroundClass}`}
            style={backgroundStyle}
          />

          {/* Particle Effect */}
          <ParticleEffect type={particleType} density={40} />

          {/* Content Container */}
          <div className="relative z-10 h-full flex flex-col">
            {/* Top Controls */}
            <div
              className={`absolute top-0 left-0 right-0 p-6 flex justify-between items-start transition-all duration-200 ${
                controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
              onClick={stopPropagation}
            >
              {/* 左上角：播放列表来源 + 进度（一行显示）*/}
              <div className="flex items-center gap-2 px-3 py-1.5 bg-black/30 backdrop-blur-md rounded-full">
                <span className="text-xs font-medium text-gray-200">
                  📻 {playlistTitle} {currentIndex + 1}/{playlist.length}
                </span>
              </div>

              {/* 右上角：切换按钮 */}
              <div className="flex gap-2">
                <button
                  onClick={playPrevious}
                  className="w-8 h-8 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center hover:bg-white/30 transition-all"
                >
                  <ChevronUp className="w-5 h-5 text-white" />
                </button>
                <button
                  onClick={playNext}
                  className="w-8 h-8 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center hover:bg-white/30 transition-all"
                >
                  <ChevronDown className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            {/* Resonance List Popup */}
            <AnimatePresence>
              {showResonanceList && isPublicMusic && currentMusic.resonanceCount > 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.8, ease: "easeInOut" }}
                  className={`absolute top-20 right-6 z-20 transition-opacity duration-200 ${
                    controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`}
                  onClick={stopPropagation}
                >
                  <p className="text-white/90 text-sm font-medium mb-3 text-right">
                    {currentMusic.resonanceCount} 人有同样的心情
                  </p>
                  <div className="flex justify-end -space-x-3">
                    {recentResonators.map((resonator, i) => (
                      <motion.div
                        key={resonator.id}
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{
                          duration: 0.5,
                          delay: 0.18 + i * 0.08,
                          ease: "easeInOut"
                        }}
                        className="rounded-full"
                        style={{ zIndex: 10 - i }}
                      >
                        <UserAvatar
                          src={resonator.avatar}
                          name={resonator.name}
                          className="w-9 h-9 border-2 border-white/45 shadow-[0_6px_18px_rgba(255,255,255,0.16)]"
                          fallbackClassName="bg-white/90 text-violet-700"
                        />
                      </motion.div>
                    ))}
                    {currentMusic.resonanceCount > recentResonators.length && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.6, delay: 0.8, ease: "easeInOut" }}
                        className="w-9 h-9 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white/40 flex items-center justify-center"
                      >
                        <span className="text-xs text-white/90 font-medium">
                          +{currentMusic.resonanceCount - recentResonators.length}
                        </span>
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Center - Waveform - 整个区域可点击播放/暂停 */}
            <div className="flex-1 flex items-center justify-center px-6" onClick={(e) => { e.stopPropagation(); togglePlayback(); }}>
              <AnimatePresence mode="wait" initial={false}>
                {isPlaying ? (
                  <motion.div
                    key="waveform"
                    className="w-full max-w-md pointer-events-none"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <Waveform isPlaying color="bg-white/80" size="lg" barCount={50} />
                  </motion.div>
                ) : (
                  <motion.div
                    key="play-button"
                    className="w-20 h-20 bg-white/30 backdrop-blur-md rounded-full flex items-center justify-center shadow-2xl pointer-events-none"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <PlayIcon className="w-10 h-10 text-white ml-1" fill="white" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bottom Info */}
            <div
              className={`p-6 pb-24 space-y-4 transition-all duration-200 ${
                controlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
              onClick={stopPropagation}
            >
              {/* Author Info */}
              <div className="flex items-center justify-between gap-3">
                <div
                  className="flex items-center gap-3 cursor-pointer"
                  onClick={() => {
                    if (currentMusic.authorId) {
                      navigate(`/user/${currentMusic.authorId}`);
                    }
                  }}
                >
                  <UserAvatar
                    src={currentMusic.authorAvatar}
                    name={currentMusic.author}
                    className="w-12 h-12 border-2 border-white/50"
                    fallbackClassName="bg-white/90 text-indigo-700"
                  />
                  <div>
                    <p className="text-white font-semibold">{currentMusic.author}</p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/70">
                      <span>{new Date(currentMusic.createdAt).toLocaleDateString("zh-CN")}</span>
                      <span className="opacity-60">·</span>
                      <span className="inline-flex items-center gap-1">
                        <PlayIcon className="w-3.5 h-3.5" />
                        <span>{currentMusic.duration}s</span>
                      </span>
                      {shouldShowPlayCount && (
                        <>
                          <span className="opacity-60">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Headphones className="w-3.5 h-3.5" />
                            <span>{formatPlayCount(currentMusic.playCount)}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {/* {currentMusic.authorId && currentMusic.authorId !== currentUserId && (
                  <FollowButton userId={currentMusic.authorId} />
                )} */}
              </div>

              {/* Music Info */}
              <div>
                <h2 className="text-2xl font-bold text-white mb-2">
                  {truncateDisplayText(currentMusic.title, 9)}
                </h2>
                <p className="text-white/90 text-base mb-3">
                  💭 "{truncateDisplayText(currentMusic.description, 18)}"
                </p>
                <div className="flex flex-wrap gap-2">
                  {currentMusic.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 bg-white/20 backdrop-blur-md text-white text-sm rounded-full"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-3 gap-3">
                <motion.button
                  onClick={handleResonance}
                  className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium transition-all ${
                    currentMusic.isResonated
                      ? "bg-white text-indigo-600"
                      : "bg-white/20 backdrop-blur-md text-white"
                  } ${resonancePending ? "opacity-70 pointer-events-none" : ""}`}
                  whileTap={{ scale: 0.95 }}
                >
                  <Heart
                    className={`w-5 h-5 ${
                      currentMusic.isResonated ? "fill-indigo-600" : ""
                    }`}
                  />
                  <span className="text-sm">
                    {currentMusic.resonanceCount}
                  </span>
                </motion.button>

                <motion.button
                  onClick={handleFavorite}
                  className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium transition-all ${
                    currentMusic.isFavorited
                      ? "bg-yellow-500 text-white"
                      : "bg-white/20 backdrop-blur-md text-white"
                  } ${favoritePending ? "opacity-70 pointer-events-none" : ""}`}
                  whileTap={{ scale: 0.95 }}
                >
                  <Star
                    className={`w-5 h-5 ${
                      currentMusic.isFavorited ? "fill-white" : ""
                    }`}
                  />
                </motion.button>

                <motion.button
                  onClick={() => setShowShareModal(true)}
                  className="flex items-center justify-center gap-2 py-3 px-4 bg-white/20 backdrop-blur-md text-white rounded-xl font-medium"
                  whileTap={{ scale: 0.95 }}
                >
                  <Share2 className="w-5 h-5" />
                </motion.button>
              </div>

              {/* Progress indicator */}
              <div className="flex items-center justify-center gap-2 pt-2">
                {playlist.slice(0, 10).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-1 rounded-full transition-all ${
                      idx === currentIndex
                        ? "w-6 bg-white"
                        : "w-1 bg-white/40"
                    }`}
                  />
                ))}
                {playlist.length > 10 && (
                  <span className="text-white/60 text-xs">...</span>
                )}
              </div>
            </div>
          </div>

        </motion.div>
      </AnimatePresence>

      {/* Share Modal */}
      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        music={currentMusic}
        onOpenCardGenerator={() => setShowCardModal(true)}
        onMusicUpdate={(updates) =>
          updateMusicInPlaylist(currentMusic.id, updates)
        }
      />

      {/* Share Card Modal */}
      <ShareCardModal
        isOpen={showCardModal}
        onClose={() => setShowCardModal(false)}
        music={currentMusic}
        resonators={recentResonators}
      />
    </div>
  );
}
