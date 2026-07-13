import { FrontendMusic, resolveMusicGradientClass, resolveMusicGradientStyle } from "../config/adapters";
import { Heart, Star, Play, Shield, Lock, Link2, Globe, Headphones } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { FollowButton } from "./FollowButton";
import { useAuth } from "../contexts/AuthContext";
import { UserAvatar } from "./UserAvatar";
import { LoginRequiredDialog } from "./LoginRequiredDialog";
import { formatPlayCount } from "../utils/metrics";

interface MusicCardProps {
  music: FrontendMusic;
  onResonance?: (id: string) => void;
  onFavorite?: (id: string) => void;
  showAuthor?: boolean;
  onClick?: () => void;
  showVisibility?: boolean; // 是否显示可见性状态（仅在"我的创作"中显示）
  onShare?: (id: string) => void; // 生成分享链接
  onPublish?: (id: string) => void; // 发布到发现
  onUnshare?: (id: string) => void; // 取消分享
  onUnpublish?: (id: string) => void; // 取消公开
}

const DEFAULT_OVERLAY_OPACITY = {
  header: "bg-white/68",
  topBottomGradientFrom: "from-white/34",
  topBottomGradientVia: "via-white/12",
  topBottomGradientTo: "to-transparent",
  topBottomHeight: "h-16",
  playButton: "bg-white/30",
  playButtonHover: "hover:bg-white/40",
  footer: "bg-white/64",
  border: "border-white/24",
};

export function MusicCard({ 
  music, 
  onResonance, 
  onFavorite,
  showAuthor = true,
  onClick,
  showVisibility = false,
  onShare,
  onPublish,
  onUnshare,
  onUnpublish,
}: MusicCardProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState("互动");
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const handlePlay = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsPlaying(!isPlaying);
  };

  const handleResonance = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // 检查登录状态
    if (!isAuthenticated) {
      setLoginPrompt("点赞");
      setShowLoginDialog(true);
      return;
    }
    
    onResonance?.(music.id);
  };

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // 检查登录状态
    if (!isAuthenticated) {
      setLoginPrompt("收藏");
      setShowLoginDialog(true);
      return;
    }
    
    onFavorite?.(music.id);
  };

  const handleAuthorClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/user/${music.authorId}`);
  };

  const formatTime = (date: string) => {
    const now = new Date();
    const created = new Date(date);
    const diff = now.getTime() - created.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    
    if (hours < 1) return "刚刚";
    if (hours < 24) return `${hours}小时前`;
    return `${Math.floor(hours / 24)}天前`;
  };

  const centerGradientClass = resolveMusicGradientClass({
    moodSceneId: music.moodSceneId,
    emotionType: music.emotionType,
    themeConfig: music.themeConfig,
    tags: music.tags,
  });
  const centerGradientStyle = resolveMusicGradientStyle({
    emotionColor: music.emotionColor,
    moodSceneId: music.moodSceneId,
    emotionType: music.emotionType,
    themeConfig: music.themeConfig,
    tags: music.tags,
  });
  const overlayOpacity = DEFAULT_OVERLAY_OPACITY;
  const normalizedVisibility = (music.visibility || "").toLowerCase() as FrontendMusic["visibility"];
  const hasVisibilityActions =
    normalizedVisibility === "private" ||
    normalizedVisibility === "shared" ||
    normalizedVisibility === "public";
  const shouldShowPlayCount = (music.playCount ?? 0) > 0;

  return (
    <motion.div
      onClick={onClick}
      className={`relative transform-gpu isolate rounded-2xl overflow-hidden border border-white/24 shadow-[0_12px_32px_rgba(15,23,42,0.12)] mb-4 ${onClick ? 'cursor-pointer' : ''}`}
      style={{ willChange: "transform" }}
      whileTap={{ scale: 0.98 }}
    >
      <div
        className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${centerGradientClass}`}
        style={centerGradientStyle}
      />
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 ${overlayOpacity.topBottomHeight} rounded-t-2xl bg-gradient-to-b ${overlayOpacity.topBottomGradientFrom} ${overlayOpacity.topBottomGradientVia} ${overlayOpacity.topBottomGradientTo}`}
      />
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 ${overlayOpacity.topBottomHeight} rounded-b-2xl bg-gradient-to-t ${overlayOpacity.topBottomGradientFrom} ${overlayOpacity.topBottomGradientVia} ${overlayOpacity.topBottomGradientTo}`}
      />

      {showAuthor && (
        <div className={`relative z-10 flex items-center gap-2 px-4 pt-4 pb-2 ${overlayOpacity.header} backdrop-blur-md border-b ${overlayOpacity.border}`}>
          <div onClick={handleAuthorClick}>
            <UserAvatar
              src={music.authorAvatar}
              name={music.author}
              className="w-8 h-8 cursor-pointer"
              fallbackClassName="bg-white text-indigo-700"
            />
          </div>
          <div className="flex-1 cursor-pointer" onClick={handleAuthorClick}>
            <p className="text-sm font-medium text-gray-900">{music.author}</p>
            <p className="text-xs text-gray-500">{formatTime(music.createdAt)}</p>
          </div>
          {/* {music.isCertified && (
            <div className="flex items-center justify-center w-6 h-6 text-indigo-600">
              <Shield className="w-4 h-4" />
            </div>
          )} */}
          {/* {music.authorId && <FollowButton userId={music.authorId} size="sm" />} */}
        </div>
      )}

      <div className="relative px-6 py-7 overflow-hidden">
        <div className="text-center">
          <motion.div
            animate={isPlaying ? { scale: [1, 1.1, 1] } : {}}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="relative z-10 inline-flex items-center justify-center"
          >
            <button
              onClick={handlePlay}
              className={`w-16 h-16 rounded-full ${overlayOpacity.playButton} backdrop-blur-md flex items-center justify-center ${overlayOpacity.playButtonHover} transition-all shadow-lg`}
            >
              <Play className="w-7 h-7 text-white fill-white" />
            </button>
          </motion.div>
        </div>
      </div>

      <div className={`relative z-10 px-4 py-4 ${overlayOpacity.footer} backdrop-blur-md border-t ${overlayOpacity.border}`}>
        {/* 状态标识 */}
        {showVisibility && (
          <div className="flex items-center gap-2 mb-3">
            {music.visibility === 'private' && (
              <span className="flex items-center gap-1 text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded-full">
                <Lock className="w-3 h-3" />
                <span>私密</span>
              </span>
            )}
            {music.visibility === 'shared' && (
              <span className="flex items-center gap-1 text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full">
                <Link2 className="w-3 h-3" />
                <span>已分享</span>
              </span>
            )}
            {music.visibility === 'public' && (
              <span className="flex items-center gap-1 text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">
                <Globe className="w-3 h-3" />
                <span>已公开</span>
              </span>
            )}
          </div>
        )}

        <h3 className="text-lg font-semibold text-gray-900 mb-1">
          {music.title}
        </h3>
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">
          💭 "{music.description}"
        </p>

        <div className="flex flex-wrap gap-2 mb-3">
          {music.tags.map((tag) => (
            <span
              key={tag}
              className="text-xs px-2 py-1 bg-gray-100 text-gray-700 rounded-full"
            >
              #{tag}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1 text-sm text-gray-700">
            <Play className="w-4 h-4" />
            <span>{music.duration}s</span>
          </span>

          {shouldShowPlayCount && (
            <span className="flex items-center gap-1 text-sm text-gray-700">
              <Headphones className="w-4 h-4" />
              <span>{formatPlayCount(music.playCount)}</span>
            </span>
          )}

          <button
            onClick={handleResonance}
            className={`flex items-center gap-1 text-sm transition-colors ${
              music.isResonated 
                ? "text-indigo-600" 
                : "text-gray-700 hover:text-indigo-600"
            }`}
          >
            <Heart 
              className={`w-4 h-4 ${music.isResonated ? "fill-indigo-600" : ""}`} 
            />
            <span className="font-medium">
              {music.resonanceCount}
            </span>
          </button>

          <button
            onClick={handleFavorite}
            className={`flex items-center gap-1 text-sm ml-auto transition-colors ${
              music.isFavorited 
                ? "text-yellow-500" 
                : "text-gray-700 hover:text-yellow-500"
            }`}
          >
            <Star className={`w-4 h-4 ${music.isFavorited ? "fill-yellow-500" : ""}`} />
          </button>
        </div>

        {/* 操作按钮 */}
        {showVisibility && hasVisibilityActions && (
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-200">
            {normalizedVisibility === 'private' && (
              <>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onShare?.(music.id);
                  }}
                  className="flex-1 px-3 py-2 bg-indigo-50 text-indigo-600 rounded-lg text-sm font-medium hover:bg-indigo-100 transition-colors flex items-center justify-center gap-1"
                >
                  <Link2 className="w-4 h-4" />
                  <span>生成分享链接</span>
                </button>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onPublish?.(music.id);
                  }}
                  className="flex-1 px-3 py-2 bg-green-50 text-green-600 rounded-lg text-sm font-medium hover:bg-green-100 transition-colors flex items-center justify-center gap-1"
                >
                  <Globe className="w-4 h-4" />
                  <span>发布到发现</span>
                </button>
              </>
            )}
            {normalizedVisibility === 'shared' && (
              <>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onShare?.(music.id);
                  }}
                  className="flex-1 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-100 transition-colors flex items-center justify-center gap-1"
                >
                  <Link2 className="w-4 h-4" />
                  <span>查看分享链接</span>
                </button>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onUnshare?.(music.id);
                  }}
                  className="flex-1 px-3 py-2 bg-rose-50 text-rose-600 rounded-lg text-sm font-medium hover:bg-rose-100 transition-colors flex items-center justify-center gap-1"
                >
                  <Lock className="w-4 h-4" />
                  <span>取消分享</span>
                </button>
              </>
            )}
            {normalizedVisibility === 'public' && (
              <>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onShare?.(music.id);
                  }}
                  className="flex-1 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-100 transition-colors flex items-center justify-center gap-1"
                >
                  <Link2 className="w-4 h-4" />
                  <span>查看分享链接</span>
                </button>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onUnpublish?.(music.id);
                  }}
                  className="flex-1 px-3 py-2 bg-amber-50 text-amber-700 rounded-lg text-sm font-medium hover:bg-amber-100 transition-colors flex items-center justify-center gap-1"
                >
                  <Globe className="w-4 h-4" />
                  <span>取消公开</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
      <LoginRequiredDialog
        open={showLoginDialog}
        onOpenChange={setShowLoginDialog}
        feature={`进行${loginPrompt}`}
        onConfirm={() => {
          setShowLoginDialog(false);
          navigate("/login");
        }}
      />
    </motion.div>
  );
}
