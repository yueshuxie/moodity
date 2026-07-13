import { useState } from "react";
import { Heart, Star } from "lucide-react";
import { motion } from "motion/react";
import { useNavigate } from "react-router";
import { useAuth } from "../contexts/AuthContext";
import { FrontendMusic, resolveMusicGradientStyle } from "../config/adapters";
import { UserAvatar } from "./UserAvatar";
import { LoginRequiredDialog } from "./LoginRequiredDialog";

interface DiscoverCardProps {
  music: FrontendMusic;
  onFavorite?: (id: string) => void;
  onClick?: () => void;
}

export function DiscoverCard({ music, onFavorite, onClick }: DiscoverCardProps) {
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [loginPrompt, setLoginPrompt] = useState("");
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const gradientStyle = resolveMusicGradientStyle({
    emotionColor: music.emotionColor,
    moodSceneId: music.moodSceneId,
    emotionType: music.emotionType,
    themeConfig: music.themeConfig,
    tags: music.tags,
  });

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      setLoginPrompt("收藏");
      setShowLoginDialog(true);
      return;
    }
    onFavorite?.(music.id);
  };

  return (
    <>
      <motion.div
        onClick={onClick}
        className="relative rounded-2xl overflow-hidden cursor-pointer break-inside-avoid mb-3 min-h-[230px] flex flex-col"
        style={{ ...gradientStyle, backgroundColor: "#374151" }}
        whileTap={{ scale: 0.97 }}
      >
        {/* 半透明头像水印 */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-50">
          <UserAvatar
            src={music.authorAvatar}
            name={music.author}
            className="w-30 h-30"
            fallbackClassName="bg-white/80 text-indigo-700 text-3xl"
          />
        </div>

        {/* 右上角：收藏 + 爱心数量 */}
        <div className="relative z-10 flex items-center justify-end gap-1.5 p-3 pb-0">
          <button
            onClick={handleFavorite}
            className={`flex items-center gap-0.5 p-1 rounded-full transition-colors ${
              music.isFavorited
                ? "bg-yellow-500/30"
                : "bg-black/20 hover:bg-black/30"
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${music.isFavorited ? "fill-yellow-400 text-yellow-400" : "text-white/80"}`}
            />
            {(music.favoriteCount ?? 0) > 0 && (
              <span className="text-white/90 text-xs font-medium">{music.favoriteCount}</span>
            )}
          </button>
          <div className="flex items-center gap-0.5 bg-black/20 rounded-full px-1.5 py-0.5">
            <Heart
              className={`w-3 h-3 ${music.isResonated ? "fill-white text-white" : "text-white/80"}`}
            />
            <span className="text-white/90 text-xs font-medium">
              {music.resonanceCount}
            </span>
          </div>
        </div>

        {/* 弹性空间，撑开卡片高度 */}
        <div className="flex-1" />

        {/* 标题 + 描述 + 标签 */}
        <div className="relative z-10 px-3 pb-2">
          <h3 className="text-white text-sm font-semibold leading-snug line-clamp-2">
            {music.title}
          </h3>
          {music.description && (
            <p className="text-white/70 text-xs mt-1 line-clamp-1">
              {music.description}
            </p>
          )}
          {music.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {music.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="px-1.5 py-0.5 bg-white/15 text-white/80 text-[10px] rounded-full"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 底部遮罩 + 作者信息 */}
        <div
          className="relative z-10 px-3 py-2.5"
          style={{
            backgroundImage: "linear-gradient(to top, rgba(0,0,0,0.75), rgba(0,0,0,0.45), transparent)",
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <UserAvatar
                src={music.authorAvatar}
                name={music.author}
                className="w-5 h-5"
                fallbackClassName="bg-white/80 text-indigo-700 text-[8px]"
              />
              <span className="text-white/90 text-xs truncate">{music.author}</span>
            </div>
            <span className="text-white/70 text-xs flex-shrink-0 ml-2">{music.duration}s</span>
          </div>
        </div>
      </motion.div>

      <LoginRequiredDialog
        open={showLoginDialog}
        onOpenChange={setShowLoginDialog}
        feature={`进行${loginPrompt}`}
        onConfirm={() => {
          setShowLoginDialog(false);
          navigate("/login");
        }}
      />
    </>
  );
}
