import { useNavigate } from "react-router";
import { FrontendMusic, adaptMusic } from "../config/adapters";
import { musicApi } from "../services/api";
import { Plus, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import { ParticleEffect } from "../components/ParticleEffect";
import {
  getFallbackEnvironmentContext,
  getLinkedCreateEnvironmentContext,
} from "../services/environment";
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { usePlayer } from "../contexts/PlayerContext";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";
import { waitForGeneratedMusic } from "../services/musicGeneration";
import {
  ACTIVE_GENERATION_SESSION_CHANGE_EVENT,
  ActiveGenerationSession,
  clearActiveGenerationSession,
  loadActiveGenerationSession,
} from "../services/generationSession";

const RECENT_CREATIONS_PAGE_SIZE = 8;
const RECENT_CREATIONS_VISIBLE_COUNT = 7;
const cachedRecentCreations: Record<string, FrontendMusic[]> = {};
const cachedRecentCreationIndices: Record<string, number> = {};

function getRecentCreationsCacheScope(userId?: string) {
  return userId || "guest";
}

function getRecentCreationsCacheKey(userId?: string) {
  return `recent-creations-${getRecentCreationsCacheScope(userId)}`;
}

function formatGenerationElapsed(seconds: number): string {
  if (seconds < 60) {
    return `${seconds}秒`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}分${remainingSeconds.toString().padStart(2, "0")}秒`;
}

export function Create() {
  const navigate = useNavigate();
  const [envContext, setEnvContext] = useState(() =>
    getFallbackEnvironmentContext(),
  );
  const player = usePlayer();
  const { isAuthenticated, user } = useAuth();
  const cacheKey = getRecentCreationsCacheKey(user?.id);
  const [myMusicList, setMyMusicList] = useState<FrontendMusic[]>(
    () => cachedRecentCreations[cacheKey] ?? [],
  );
  const [hasLoadedMyMusic, setHasLoadedMyMusic] = useState(
    () => Boolean(cachedRecentCreations[cacheKey]?.length),
  );
  const [activeCreationIndex, setActiveCreationIndex] = useState(
    () => cachedRecentCreationIndices[cacheKey] ?? 0,
  );
  const [activeGenerationSession, setActiveGenerationSession] =
    useState<ActiveGenerationSession | null>(() =>
      loadActiveGenerationSession(user?.id),
    );
  const [generationElapsedSeconds, setGenerationElapsedSeconds] = useState(0);
  const [recentCreationsViewportCenter, setRecentCreationsViewportCenter] = useState(0);
  const recentCreationsScrollRef = useRef<HTMLDivElement | null>(null);
  const recentCreationItemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const recentCreationsScrollFrameRef = useRef<number | null>(null);
  const hasRestoredRecentCreationFocusRef = useRef(false);
  const visibleMyMusic = myMusicList.slice(0, RECENT_CREATIONS_VISIBLE_COUNT);
  const visibleMyMusicSignature = visibleMyMusic.map((music) => music.id).join("|");
  const hasCreations = myMusicList.length > 0;
  const hasMoreCreations = myMusicList.length > RECENT_CREATIONS_VISIBLE_COUNT;
  const refreshRecentCreations = useCallback(async () => {
    if (!isAuthenticated) {
      cachedRecentCreations[cacheKey] = [];
      setMyMusicList([]);
      setHasLoadedMyMusic(true);
      return;
    }

    const result = await musicApi.listMusic({
      type: "my",
      sort: "latest",
      pageSize: RECENT_CREATIONS_PAGE_SIZE,
    });
    const nextMusicList = result.items.map(adaptMusic);
    cachedRecentCreations[cacheKey] = nextMusicList;
    setMyMusicList(nextMusicList);
    setHasLoadedMyMusic(true);
  }, [cacheKey, isAuthenticated]);

  useEffect(() => {
    let isMounted = true;

    void (async () => {
      try {
        const linkedEnv = await getLinkedCreateEnvironmentContext();
        if (isMounted) {
          setEnvContext(linkedEnv);
        }
      } catch {
        if (isMounted) {
          setEnvContext(getFallbackEnvironmentContext());
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setActiveGenerationSession(loadActiveGenerationSession(user?.id));

    const handleActiveGenerationSessionChange = (event: Event) => {
      const detail =
        (event as CustomEvent<{ session?: ActiveGenerationSession | null }>)
          .detail;
      setActiveGenerationSession(detail?.session ?? null);
    };

    window.addEventListener(
      ACTIVE_GENERATION_SESSION_CHANGE_EVENT,
      handleActiveGenerationSessionChange as EventListener,
    );

    return () => {
      window.removeEventListener(
        ACTIVE_GENERATION_SESSION_CHANGE_EVENT,
        handleActiveGenerationSessionChange as EventListener,
      );
    };
  }, [user?.id]);

  useEffect(() => {
    if (!activeGenerationSession?.startedAt) {
      setGenerationElapsedSeconds(0);
      return;
    }

    setGenerationElapsedSeconds(
      Math.max(0, Math.floor((Date.now() - activeGenerationSession.startedAt) / 1000)),
    );

    const timer = window.setInterval(() => {
      setGenerationElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - activeGenerationSession.startedAt) / 1000)),
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeGenerationSession?.startedAt]);

  useEffect(() => {
    if (!isAuthenticated) {
      cachedRecentCreations[cacheKey] = [];
      setMyMusicList([]);
      setHasLoadedMyMusic(true);
      return;
    }

    const cached = cachedRecentCreations[cacheKey];
    setMyMusicList(cached ?? []);
    setHasLoadedMyMusic(Boolean(cached?.length));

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
        cachedRecentCreations[cacheKey] = nextMusicList;
        setMyMusicList(nextMusicList);
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }

        setMyMusicList(cachedRecentCreations[cacheKey] ?? []);
      })
      .finally(() => {
        if (isMounted) {
          setHasLoadedMyMusic(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [cacheKey, isAuthenticated]);

  useEffect(() => {
    if (!activeGenerationSession?.jobId || !isAuthenticated) {
      return;
    }

    const abortController = new AbortController();

    void waitForGeneratedMusic(activeGenerationSession.jobId, {
      signal: abortController.signal,
    })
      .then(async (generatedMusic) => {
        if (abortController.signal.aborted) {
          return;
        }

        clearActiveGenerationSession(user?.id);

        if (generatedMusic) {
          const merged = [
            generatedMusic,
            ...(cachedRecentCreations[cacheKey] ?? []).filter(
              (music) => music.id !== generatedMusic.id,
            ),
          ].slice(0, RECENT_CREATIONS_PAGE_SIZE);
          cachedRecentCreations[cacheKey] = merged;
          cachedRecentCreationIndices[cacheKey] = 0;
          hasRestoredRecentCreationFocusRef.current = false;
          setActiveCreationIndex(0);
          setMyMusicList(merged);
          setHasLoadedMyMusic(true);
        }

        try {
          await refreshRecentCreations();
        } catch {
          // Keep optimistic list on refresh failure.
        }
      })
      .catch((error: unknown) => {
        if (
          abortController.signal.aborted ||
          (error as { name?: string } | null)?.name === "AbortError"
        ) {
          return;
        }

        clearActiveGenerationSession(user?.id);
        toast.error(
          error instanceof Error ? error.message : "音乐生成失败，请重试",
        );
      });

    return () => {
      abortController.abort();
    };
  }, [
    activeGenerationSession?.jobId,
    cacheKey,
    isAuthenticated,
    refreshRecentCreations,
    user?.id,
  ]);

  useEffect(() => {
    hasRestoredRecentCreationFocusRef.current = false;
    setActiveCreationIndex(cachedRecentCreationIndices[cacheKey] ?? 0);
  }, [cacheKey]);

  useEffect(() => {
    recentCreationItemRefs.current = [];
    hasRestoredRecentCreationFocusRef.current = false;
    if (recentCreationsScrollFrameRef.current !== null) {
      window.cancelAnimationFrame(recentCreationsScrollFrameRef.current);
      recentCreationsScrollFrameRef.current = null;
    }
    setRecentCreationsViewportCenter(0);
  }, [visibleMyMusicSignature]);

  useEffect(() => {
    if (visibleMyMusic.length === 0) {
      setActiveCreationIndex(0);
      return;
    }

    setActiveCreationIndex((currentIndex) =>
      Math.min(currentIndex, visibleMyMusic.length - 1),
    );
  }, [visibleMyMusic.length]);

  useEffect(() => {
    cachedRecentCreationIndices[cacheKey] = activeCreationIndex;
  }, [activeCreationIndex, cacheKey]);

  useEffect(() => {
    return () => {
      if (recentCreationsScrollFrameRef.current !== null) {
        window.cancelAnimationFrame(recentCreationsScrollFrameRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    const container = recentCreationsScrollRef.current;
    if (!container) {
      return;
    }

    const updateViewportCenter = () => {
      setRecentCreationsViewportCenter(
        container.scrollLeft + container.clientWidth / 2,
      );
    };

    updateViewportCenter();
    window.addEventListener("resize", updateViewportCenter);
    return () => {
      window.removeEventListener("resize", updateViewportCenter);
    };
  }, [visibleMyMusicSignature]);

  const scrollToCreationIndex = (
    index: number,
    behavior: ScrollBehavior = "smooth",
  ) => {
    const container = recentCreationsScrollRef.current;
    const targetCard = recentCreationItemRefs.current[index];
    if (!container || !targetCard) {
      return;
    }

    const targetScrollLeft = Math.max(
      0,
      targetCard.offsetLeft + targetCard.offsetWidth / 2 - container.clientWidth / 2,
    );

    container.scrollTo({
      left: targetScrollLeft,
      behavior,
    });
  };

  useLayoutEffect(() => {
    if (
      visibleMyMusic.length === 0 ||
      hasRestoredRecentCreationFocusRef.current
    ) {
      return;
    }

    const targetIndex = Math.min(
      cachedRecentCreationIndices[cacheKey] ?? 0,
      visibleMyMusic.length - 1,
    );

    const container = recentCreationsScrollRef.current;
    const targetCard = recentCreationItemRefs.current[targetIndex];
    if (!container || !targetCard) {
      return;
    }

    const targetScrollLeft = Math.max(
      0,
      targetCard.offsetLeft + targetCard.offsetWidth / 2 - container.clientWidth / 2,
    );

    container.scrollTo({
      left: targetScrollLeft,
      behavior: "auto",
    });
    setRecentCreationsViewportCenter(
      container.scrollLeft + container.clientWidth / 2,
    );
    hasRestoredRecentCreationFocusRef.current = true;
  }, [cacheKey, visibleMyMusicSignature]);

  const handleRecentCreationsScroll = () => {
    const container = recentCreationsScrollRef.current;
    if (
      !container ||
      visibleMyMusic.length === 0 ||
      recentCreationsScrollFrameRef.current !== null
    ) {
      return;
    }

    recentCreationsScrollFrameRef.current = window.requestAnimationFrame(() => {
      const viewportCenter = container.scrollLeft + container.clientWidth / 2;
      setRecentCreationsViewportCenter(viewportCenter);
      let closestIndex = activeCreationIndex;
      let closestDistance = Number.POSITIVE_INFINITY;

      recentCreationItemRefs.current.forEach((item, index) => {
        if (!item) {
          return;
        }

        const itemCenter = item.offsetLeft + item.offsetWidth / 2;
        const distance = Math.abs(itemCenter - viewportCenter);
        if (distance < closestDistance) {
          closestDistance = distance;
          closestIndex = index;
        }
      });

      if (closestIndex !== activeCreationIndex) {
        setActiveCreationIndex(closestIndex);
      }

      recentCreationsScrollFrameRef.current = null;
    });
  };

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
        className={`relative px-6 pt-8 pb-6 overflow-hidden`}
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
          onClick={() => {
            if (activeGenerationSession) {
              navigate(activeGenerationSession.route, {
                state: { resumeFromCreateHome: true },
              });
              return;
            }

            navigate("/create/new");
          }}
          className="relative z-10 mt-5 w-full bg-white/20 backdrop-blur-md border-2 border-white/40 rounded-3xl py-8 flex flex-col items-center justify-center shadow-2xl hover:bg-white/30 transition-all group"
          whileTap={{ scale: 0.98 }}
          whileHover={{ scale: 1.02 }}
        >
          <motion.div
            key={activeGenerationSession ? "create-generating" : "create-idle"}
            className={`w-16 h-16 rounded-full flex items-center justify-center mb-3 shadow-lg ${
              activeGenerationSession?.themeGradient
                ? `bg-gradient-to-br ${activeGenerationSession.themeGradient}`
                : "bg-white"
            }`}
            animate={
              activeGenerationSession
                ? { scale: [1, 1.08, 1], rotate: [0, 360] }
                : { scale: [1, 1.1, 1], rotate: 0 }
            }
            transition={{
              duration: activeGenerationSession ? 2.2 : 2,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            <Plus
              className={`w-10 h-10 ${
                activeGenerationSession?.themeGradient
                  ? "text-white"
                  : "text-indigo-600"
              }`}
              strokeWidth={3}
            />
          </motion.div>
          <p className="text-white text-lg font-semibold">
            {activeGenerationSession ? "正在努力生成音乐" : "用音乐记录此刻心情"}
          </p>
          <p className="text-white/70 text-sm mt-1">
            {activeGenerationSession
              ? `已耗时 ${formatGenerationElapsed(generationElapsedSeconds)}`
              : "一键生成专属音乐"}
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

          {/* Cover Flow */}
          <div className="-mx-6">
            {!hasLoadedMyMusic && !hasCreations && (
              <div className="flex gap-4 overflow-x-auto px-6 pb-6 scrollbar-hide">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={`recent-creation-skeleton-${index}`}
                    className={`h-[192px] flex-shrink-0 rounded-[28px] bg-white/16 backdrop-blur-sm border border-white/18 animate-pulse ${
                      index === 1 ? "w-[76vw] max-w-[17.5rem] scale-100 opacity-100" : "w-[66vw] max-w-[15.5rem] scale-95 opacity-70"
                    }`}
                  />
                ))}
              </div>
            )}

            {hasCreations && (
              <>
                <div
                  key={`${cacheKey}-${visibleMyMusicSignature}`}
                  ref={recentCreationsScrollRef}
                  onScroll={handleRecentCreationsScroll}
                  className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-2 scrollbar-hide"
                  style={{
                    paddingLeft: "max(1.5rem, calc(50% - min(17.5rem, 76vw) / 2))",
                    paddingRight: "max(1.5rem, calc(50% - min(17.5rem, 76vw) / 2))",
                  }}
                >
                  {visibleMyMusic.map((music, index) => {
                    const itemNode = recentCreationItemRefs.current[index];
                    const fallbackDistance = Math.abs(index - activeCreationIndex);
                    const fallbackDirection = index === activeCreationIndex ? 0 : index < activeCreationIndex ? -1 : 1;
                    const itemCenter = itemNode ? itemNode.offsetLeft + itemNode.offsetWidth / 2 : null;
                    const referenceWidth = itemNode?.offsetWidth || 288;
                    const signedOffsetRatio =
                      itemCenter !== null && recentCreationsViewportCenter > 0
                        ? (itemCenter - recentCreationsViewportCenter) / referenceWidth
                        : fallbackDirection * fallbackDistance;
                    const rawDistanceRatio =
                      itemCenter !== null && recentCreationsViewportCenter > 0
                        ? Math.abs(signedOffsetRatio)
                        : fallbackDistance;
                    const distanceRatio = Math.min(rawDistanceRatio, 2);
                    const proximity = Math.max(0, 1 - distanceRatio / 1.6);
                    const scale = 0.66 + proximity * 0.34;
                    const opacity = 0.42 + proximity * 0.58;
                    const verticalOffset = (1 - proximity) * 18;
                    const rotation = Math.max(-1.15, Math.min(signedOffsetRatio, 1.15)) * 7;
                    const transformOrigin =
                      signedOffsetRatio < -0.02
                        ? "right center"
                        : signedOffsetRatio > 0.02
                          ? "left center"
                          : "center center";
                    const isActive = index === activeCreationIndex;

                    return (
                      <div
                        key={music.id}
                        ref={(node) => {
                          recentCreationItemRefs.current[index] = node;
                        }}
                        className="w-[76vw] max-w-[17.5rem] flex-shrink-0 snap-center"
                      >
                        <motion.button
                          onClick={() => {
                            const isSameRecentPlaylist =
                              player.playlistSource === "create" &&
                              player.playlistTitle === "最近创作" &&
                              player.currentFrontendMusic?.id === music.id &&
                              player.playlist.length === visibleMyMusic.length &&
                              player.playlist.every(
                                (item, playlistIndex) =>
                                  item.id === visibleMyMusic[playlistIndex]?.id,
                              );

                            if (!isSameRecentPlaylist) {
                              player.setPlaylist(
                                visibleMyMusic,
                                index,
                                "create",
                                "最近创作",
                              );
                            }
                            navigate("/play");
                          }}
                          className="w-full text-left"
                          style={{
                            scale,
                            opacity,
                            y: verticalOffset,
                            rotate: rotation,
                            transformOrigin,
                          }}
                          whileTap={{ scale: isActive ? 0.98 : 0.9 }}
                        >
                        <div className="relative overflow-hidden rounded-[28px] shadow-[0_22px_48px_rgba(15,23,42,0.18)] will-change-transform">
                          <div
                            className={`absolute inset-0 bg-gradient-to-br ${music.emotionColor} opacity-80`}
                          />
                          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.3),transparent_48%),linear-gradient(180deg,rgba(255,255,255,0.12),rgba(15,23,42,0.12))]" />

                          <div className="relative z-10 flex min-h-[192px] flex-col justify-between p-4">
                            <div>
                              <div className="mb-3 flex items-start justify-between gap-3">
                                <div className="rounded-full border border-white/28 bg-white/16 px-3 py-1 text-[11px] font-medium text-white/95 backdrop-blur-md">
                                  最近创作
                                </div>
                                <div className="rounded-full border border-white/18 bg-black/10 px-2.5 py-1 text-[11px] text-white/85 backdrop-blur-md">
                                  {index + 1}/{visibleMyMusic.length}
                                </div>
                              </div>

                              <p
                                className="mb-2 line-clamp-2 text-lg font-bold text-white drop-shadow-md"
                                title={music.title}
                              >
                                {music.title}
                              </p>
                              <p
                                className="min-h-10 line-clamp-2 text-sm text-white/92 drop-shadow-md"
                                title={music.description}
                              >
                                💭 "{music.description}"
                              </p>
                            </div>

                            <div>
                              <div className="mb-4 flex flex-wrap gap-1.5">
                                {music.tags.slice(0, 2).map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-full border border-white/24 bg-white/20 px-2.5 py-1 text-xs text-white shadow-sm backdrop-blur-sm"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </div>

                              <div className="flex items-center justify-between border-t border-white/24 pt-3 text-xs text-white/90">
                                <span>⏱️ {music.duration}s</span>
                                <span>
                                  📅{" "}
                                  {new Date(music.createdAt).toLocaleDateString("zh-CN", {
                                    month: "numeric",
                                    day: "numeric",
                                  })}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                        </motion.button>
                      </div>
                    );
                  })}
                </div>

                {visibleMyMusic.length > 1 && (
                  <div className="mt-4 flex items-center justify-center gap-2">
                    {visibleMyMusic.map((music, index) => (
                      <button
                        key={`recent-creation-indicator-${music.id}`}
                        type="button"
                        onClick={() => {
                          setActiveCreationIndex(index);
                          scrollToCreationIndex(index);
                        }}
                        className={`h-1.5 rounded-full transition-all ${
                          index === activeCreationIndex
                            ? "w-7 bg-white"
                            : "w-1.5 bg-white/38 hover:bg-white/55"
                        }`}
                        aria-label={`查看第 ${index + 1} 首最近创作`}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {hasLoadedMyMusic && !hasCreations && (
              <div className="w-full py-3 text-center text-sm text-white/68">
                暂无作品
              </div>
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
