import { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import {
  FrontendMusic,
  adaptMusic,
  resolveMusicParticleType,
  resolveMusicGradientStyle,
} from "../config/adapters";
import { musicApi, socialApi, copyrightApi, MusicCopyrightStatus } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { Waveform } from "../components/Waveform";
import { ParticleEffect } from "../components/ParticleEffect";
import { ShareModal } from "../components/ShareModal";
import { ShareCardModal } from "../components/ShareCardModal";
import { UserAvatar } from "../components/UserAvatar";
import {
  ArrowLeft,
  Play,
  Pause,
  Heart,
  Star,
  Share2,
  ShieldCheck,
  ChevronUp,
  ChevronDown,
  Loader2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  getCopyrightStatusMeta,
  resolveCopyrightDisplayStatus,
} from "../services/copyrightStatus";
import { getCurrentPageUrl } from "../services/share";

const DEFAULT_MUSIC: FrontendMusic = {
  id: "",
  title: "音乐",
  description: "加载中...",
  tags: ["默认"],
  author: "用户",
  authorId: "",
  authorAvatar: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop",
  createdAt: new Date().toISOString(),
  duration: 30,
  resonanceCount: 0,
  isCertified: false,
  hasCopyright: false,
  isResonated: false,
  isFavorited: false,
  emotionColor: "from-indigo-900 via-purple-900 to-blue-900",
  visibility: "private",
};

// 判断背景是否为明亮色调（需要深色文字）
const isLightBackground = (emotionColor: string): boolean => {
  // 检查是否包含浅色调的颜色（100-500）
  const lightColorPattern = /(orange|yellow|amber|pink|lime|sky|cyan|emerald|teal)-(100|200|300|400|500)/;
  return lightColorPattern.test(emotionColor);
};

export function MusicDetail() {
  const { id, token } = useParams<{ id?: string; token?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [isPlaying, setIsPlaying] = useState(true);
  const [showResonanceList, setShowResonanceList] = useState(false);
  const shouldLoadMusic = Boolean(token) || (Boolean(id) && id !== "new");
  const [isLoading, setIsLoading] = useState(shouldLoadMusic);
  const touchStartY = useRef(0);
  const shareToken = token ?? searchParams.get("shareToken");

  const [music, setMusic] = useState<FrontendMusic | null>(null);
  const [isResonated, setIsResonated] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [copyrightInfo, setCopyrightInfo] = useState<MusicCopyrightStatus | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showCardModal, setShowCardModal] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadRequestId = useRef(0);

  const loadMusic = useCallback(() => {
    const requestId = ++loadRequestId.current;

    if ((!id && !token) || id === "new") {
      if (id === "new") {
        const fallbackMusic: FrontendMusic = {
          ...DEFAULT_MUSIC,
          author: "我",
          authorId: user?.id || "",
        };
        setMusic(fallbackMusic);
        setIsResonated(fallbackMusic.isResonated);
        setIsFavorited(fallbackMusic.isFavorited);
      } else {
        setLoadError("未获取到音乐ID");
      }
      setIsLoading(false);
      return Promise.resolve();
    }

    setIsLoading(true);
    setLoadError(null);
    setMusic(null);
    setIsResonated(false);
    setIsFavorited(false);

    const fetchMusic = async () => {
      try {
        const data = token
          ? await musicApi.getSharedMusic(token)
          : await musicApi.getMusic(id!, shareToken ?? undefined);

        const adapted = adaptMusic(data);
        if (shareToken) {
          adapted.shareLink = getCurrentPageUrl();
          adapted.shareToken = shareToken;
        }

        if (requestId !== loadRequestId.current) {
          return;
        }

        setMusic(adapted);
        setIsResonated(adapted.isResonated);
        setIsFavorited(adapted.isFavorited);
      } catch (err) {
        console.error("Failed to load music:", err);
        if (requestId === loadRequestId.current) {
          setLoadError("加载分享音乐失败，请重试");
        }
      } finally {
        if (requestId === loadRequestId.current) {
          setIsLoading(false);
        }
      }
    };

    return fetchMusic();
  }, [id, shareToken, token, user?.id]);

  // Fetch music from API when id changes
  useEffect(() => {
    void loadMusic();
  }, [loadMusic]);

  useEffect(() => {
    if (!music) return;

    const copyrightTargetId = token ? music.id : id;
    if (!copyrightTargetId || copyrightTargetId === "new") return;

    let cancelled = false;

    copyrightApi
      .getCopyrightStatus(copyrightTargetId)
      .then((data) => {
        if (cancelled) return;
        setCopyrightInfo(data);
        const resolvedStatus = resolveCopyrightDisplayStatus(data);
        setMusic((prev) => ({
          ...prev,
          isCertified: resolvedStatus === "anchored",
          hasCopyright: resolvedStatus !== "unclaimed",
          copyrightStatus: resolvedStatus,
          certificateId: data.certificateId ?? prev.certificateId,
          claimantAddress: data.claimantAddress ?? prev.claimantAddress,
          publishAddress: data.publishAddress ?? prev.publishAddress,
          claimTxHash: data.claimTxHash ?? data.txHash ?? prev.claimTxHash,
        }));
      })
      .catch(() => {
        if (cancelled) return;
        setCopyrightInfo(null);
      });

    return () => {
      cancelled = true;
    };
  }, [id, music, token]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const touchEndY = e.changedTouches[0].clientY;
    const diff = touchStartY.current - touchEndY;

    if (Math.abs(diff) > 50) {
      // Swipe navigation removed - previously cycled through playlist
      // Navigate back on swipe down
      if (diff < 0) {
        navigate(-1);
      }
    }
  };

  const handleResonance = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    const wasResonated = isResonated;
    try {
      if (isResonated) {
        await socialApi.removeResonance(music.id);
      } else {
        await socialApi.createResonance(music.id);
      }

      setIsResonated(!isResonated);
      setMusic((prev) => ({
        ...prev,
        isResonated: !prev.isResonated,
        resonanceCount: prev.isResonated
          ? Math.max(0, prev.resonanceCount - 1)
          : prev.resonanceCount + 1,
      }));
    } catch (error) {
      console.error("Failed to update resonance:", error);
      return;
    }

    // Show resonance list when user resonates (not when un-resonating)
    if (!wasResonated) {
      setShowResonanceList(true);
      // Auto hide after 5 seconds
      setTimeout(() => setShowResonanceList(false), 5000);
    }
  };

  const handleFavorite = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      if (isFavorited) {
        await socialApi.removeFavorite(music.id);
      } else {
        await socialApi.createFavorite(music.id);
      }

      setIsFavorited(!isFavorited);
      setMusic((prev) => ({
        ...prev,
        isFavorited: !prev.isFavorited,
      }));
      void refreshUser();
    } catch (error) {
      console.error("Failed to update favorite:", error);
    }
  };

  const handleCopyright = () => {
    navigate(`/copyright/${music.id}`, {
      state: {
        musicTitle: music.title,
        prefetchedStatus: copyrightInfo ?? null,
      },
    });
  };

  if (!music) {
    if (isLoading) {
    return (
        <div className="fixed inset-0 bg-white flex items-center justify-center px-6">
          <div className="w-full max-w-xs text-center">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <Loader2 className="w-10 h-10 text-gray-600 mx-auto animate-spin" />
              <div>
                <p className="text-gray-700 text-sm">正在加载分享音乐</p>
                <div className="mt-3 h-1 bg-gray-200 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-indigo-400 rounded-full"
                    initial={{ width: "12%" }}
                    animate={{ width: ["18%", "78%", "32%"] }}
                    transition={{
                      duration: 1.2,
                      ease: "easeInOut",
                      repeat: Number.POSITIVE_INFINITY,
                      repeatType: "reverse",
                    }}
                  />
                </div>
              </div>
              <div className="pt-2">
                <Waveform isPlaying={true} color="bg-gray-500/80" size="md" barCount={32} />
              </div>
            </motion.div>
          </div>
        </div>
      );
    }

    return (
      <div className="fixed inset-0 bg-gray-100 flex items-center justify-center px-6">
        <div className="w-full max-w-sm text-center text-gray-700 bg-white/80 rounded-2xl border border-gray-200 p-5">
          <p className="text-sm">{loadError ?? "未获取到音乐信息"}</p>
          <button
            onClick={() => {
              if (!id && !token) return;
              void loadMusic();
            }}
            className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium"
          >
            重新加载
          </button>
        </div>
      </div>
    );
  }

  // 根据背景亮度决定文字和图标颜色
  const isLight = isLightBackground(music.emotionColor);
  const musicGradientStyle = resolveMusicGradientStyle({
    moodSceneId: music.moodSceneId,
    emotionType: music.emotionType,
    themeConfig: music.themeConfig,
    tags: music.tags,
  });
  const textColor = isLight ? "text-gray-900" : "text-white";
  const textColorSecondary = isLight ? "text-gray-700" : "text-white/90";
  const textColorTertiary = isLight ? "text-gray-600" : "text-white/70";
  const iconColor = isLight ? "text-gray-900" : "text-white";
  const buttonBgLight = isLight ? "bg-gray-900/20" : "bg-white/20";
  const buttonBgHoverLight = isLight ? "hover:bg-gray-900/30" : "hover:bg-white/30";
  const waveformColor = isLight ? "bg-gray-900/80" : "bg-white/80";
  const borderColor = isLight ? "border-gray-900/50" : "border-white/50";
  const hintColor = isLight ? "text-gray-700/60" : "text-white/60";
  const copyrightStatus = resolveCopyrightDisplayStatus(
    copyrightInfo ?? {
      isCertified: music.isCertified,
      status: music.copyrightStatus,
    },
  );
  const copyrightMeta = getCopyrightStatusMeta(copyrightStatus);

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={music.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="relative w-full h-full"
        >
          {/* Background Gradient - extends to bottom */}
          <div
            className={`absolute inset-0 bg-gradient-to-br ${music.emotionColor}`}
            style={musicGradientStyle}
          />

          {/* Particle Effect */}
          <ParticleEffect type={resolveMusicParticleType(music)} density={40} />

          {/* Content Container */}
          <div className="relative z-10 h-full flex flex-col">
            {/* Top Controls */}
            <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-center">
              {/* 左上角：返回按钮 + 版权状态 */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate(-1)}
                  className={`w-10 h-10 ${buttonBgLight} backdrop-blur-md rounded-full flex items-center justify-center ${buttonBgHoverLight} transition-colors`}
                >
                  <ArrowLeft className={`w-6 h-6 ${iconColor}`} />
                </button>

                {/* 版权状态显示 */}
                {(() => {
                  const isOwnMusic = music.authorId === user?.id;

                  // 自己的音乐
                  if (isOwnMusic) {
                    const ownButtonClass =
                      copyrightStatus === "anchored"
                        ? "bg-emerald-500/80 hover:bg-emerald-500"
                        : copyrightStatus === "claimed"
                          ? "bg-indigo-500/80 hover:bg-indigo-500"
                          : copyrightStatus === "processing"
                            ? "bg-amber-500/80 hover:bg-amber-500"
                            : "bg-orange-500/80 hover:bg-orange-500";

                    return (
                      <button
                        onClick={handleCopyright}
                        className={`flex items-center gap-1 px-3 py-1.5 backdrop-blur-md rounded-full transition-all ${ownButtonClass}`}
                      >
                        <ShieldCheck className="w-4 h-4 text-white" />
                        <span className="text-xs font-medium text-white">{copyrightMeta.shortLabel}</span>
                      </button>
                    );
                  }

                  if (copyrightStatus !== "unclaimed") {
                    return (
                      <button
                        onClick={handleCopyright}
                        className={`flex items-center gap-1 px-3 py-1.5 ${buttonBgLight} backdrop-blur-md rounded-full ${buttonBgHoverLight} transition-all`}
                      >
                        <ShieldCheck className={`w-4 h-4 ${iconColor}`} />
                        <span className={`text-xs font-medium ${textColor}`}>{copyrightMeta.shortLabel}</span>
                      </button>
                    );
                  }
                  return null;
                })()}
              </div>

              {/* 右上角：切换按钮 removed (playlist navigation no longer available) */}
            </div>

            {/* Resonance List Popup - Top Right */}
            <AnimatePresence>
              {showResonanceList && music.resonanceCount > 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.8, ease: "easeInOut" }}
                  className="absolute top-20 right-6 z-20"
                >
                  <p className={`${textColorSecondary} text-sm font-medium mb-3 text-right`}>
                    {music.resonanceCount + (isResonated && !music.isResonated ? 1 : 0)} 人有同样的心情
                  </p>
                  <div className="flex justify-end -space-x-3">
                    {[...Array(Math.min(music.resonanceCount + (isResonated && !music.isResonated ? 1 : 0), 6))].map((_, i) => (
                      <motion.img
                        key={`avatar-${i}`}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{
                          duration: 0.6,
                          delay: 0.2 + i * 0.1,
                          ease: "easeInOut"
                        }}
                        src={`https://images.unsplash.com/photo-${1500000000000 + (i + 1) * 1000000}?w=40&h=40&fit=crop`}
                        alt=""
                        className={`w-9 h-9 rounded-full border-2 ${borderColor} object-cover`}
                        style={{ zIndex: 10 - i }}
                      />
                    ))}
                    {(music.resonanceCount + (isResonated && !music.isResonated ? 1 : 0)) > 6 && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.6, delay: 0.8, ease: "easeInOut" }}
                        className={`w-9 h-9 rounded-full ${buttonBgLight} backdrop-blur-sm border-2 ${borderColor} flex items-center justify-center`}
                      >
                        <span className={`text-xs ${textColorSecondary} font-medium`}>
                          +{music.resonanceCount + (isResonated && !music.isResonated ? 1 : 0) - 6}
                        </span>
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Center - Waveform */}
            <div className="flex-1 flex items-center justify-center px-6">
              <div className="w-full max-w-md">
                <Waveform isPlaying={isPlaying} color={waveformColor} size="lg" barCount={50} />
              </div>
            </div>

            {/* Play/Pause Button */}
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
              <motion.button
                onClick={() => setIsPlaying(!isPlaying)}
                className={`w-20 h-20 ${buttonBgLight} backdrop-blur-md rounded-full flex items-center justify-center shadow-2xl`}
                whileTap={{ scale: 0.9 }}
              >
                {isPlaying ? (
                  <Pause className={`w-10 h-10 ${iconColor}`} fill={isLight ? "#111827" : "white"} />
                ) : (
                  <Play className={`w-10 h-10 ${iconColor} ml-1`} fill={isLight ? "#111827" : "white"} />
                )}
              </motion.button>
            </div>

            {/* Bottom Info */}
            <div className="p-6 pb-24 space-y-4">
              {/* Author Info - clickable for more details */}
              <button
                onClick={() => {
                  if (music.authorId) {
                    navigate(`/user/${music.authorId}`);
                  }
                }}
                className="flex items-center gap-3 w-full text-left"
              >
                <UserAvatar
                  src={music.authorAvatar}
                  name={music.author}
                  className={`w-12 h-12 border-2 ${borderColor}`}
                  fallbackClassName={isLight ? "bg-white text-gray-800" : "bg-white/90 text-indigo-700"}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className={`${textColor} font-semibold`}>{music.author}</p>
                    {music.isCertified && (
                      <ShieldCheck className={`w-4 h-4 ${iconColor}`} />
                    )}
                  </div>
                  <p className={`${textColorTertiary} text-sm`}>
                    {new Date(music.createdAt).toLocaleDateString("zh-CN")}
                  </p>
                </div>
              </button>

              {/* Music Info */}
              <div>
                <h2 className={`text-2xl font-bold ${textColor} mb-2`}>
                  {music.title}
                </h2>
                <p className={`${textColorSecondary} text-base mb-3`}>
                  {music.description}
                </p>
                <div className="flex flex-wrap gap-2">
                  {music.tags.map((tag) => (
                    <span
                      key={tag}
                      className={`px-3 py-1 ${buttonBgLight} backdrop-blur-md ${textColor} text-sm rounded-full`}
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
                    isResonated
                      ? (isLight ? "bg-gray-900 text-white" : "bg-white text-indigo-600")
                      : `${buttonBgLight} backdrop-blur-md ${textColor}`
                  }`}
                  whileTap={{ scale: 0.95 }}
                >
                  <Heart
                    className={`w-5 h-5 ${
                      isResonated ? (isLight ? "fill-white" : "fill-indigo-600") : ""
                    }`}
                  />
                  <span className="text-sm">
                    {music.resonanceCount + (isResonated && !music.isResonated ? 1 : 0)}
                  </span>
                </motion.button>

                <motion.button
                  onClick={handleFavorite}
                  className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-medium transition-all ${
                    isFavorited
                      ? "bg-yellow-500 text-white"
                      : `${buttonBgLight} backdrop-blur-md ${textColor}`
                  }`}
                  whileTap={{ scale: 0.95 }}
                >
                  <Star
                    className={`w-5 h-5 ${
                      isFavorited ? "fill-white" : ""
                    }`}
                  />
                </motion.button>

                <motion.button
                  onClick={() => setShowShareModal(true)}
                  className={`flex items-center justify-center gap-2 py-3 px-4 ${buttonBgLight} backdrop-blur-md ${textColor} rounded-xl font-medium`}
                  whileTap={{ scale: 0.95 }}
                >
                  <Share2 className="w-5 h-5" />
                </motion.button>
              </div>

            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Share Modal */}
      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        music={music}
        onOpenCardGenerator={() => setShowCardModal(true)}
        onMusicUpdate={(updates) =>
          setMusic((prev) => ({
            ...prev,
            ...updates,
          }))
        }
      />

      {/* Share Card Modal */}
      <ShareCardModal
        isOpen={showCardModal}
        onClose={() => setShowCardModal(false)}
        music={music}
      />
    </div>
  );
}
