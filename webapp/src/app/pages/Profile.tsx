import { Music as MusicIcon, Star, Settings, LogOut, Trash2, Shield, ChevronRight, UserCheck, LogIn, Users, Info, CheckCircle, Sparkles, X } from "lucide-react";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import { useAuth } from "../contexts/AuthContext";
import { useUserCredits, useCredits } from "../contexts/CreditsContext";
import { resolveAvatarSrc, UserAvatar } from "../components/UserAvatar";
import { musicApi } from "../services/api";
import { useEffect, useRef, useState } from "react";
import type { TouchEvent } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";

export function Profile() {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout, deleteAccount } = useAuth();
  const { credits } = useUserCredits();
  const { getCreateMusicCost, getDailySpendLimit } = useCredits();
  const currentUserId = user?.id || "user_demo";  // 添加currentUserId定义
  const totalCredits = credits?.totalCredits ?? 0;
  const usedToday = credits?.usedToday ?? 0;
  const [actualMusicCount, setActualMusicCount] = useState(user?.musicCount ?? 0);
  const [actualFavoriteCount, setActualFavoriteCount] = useState(user?.favoriteCount ?? 0);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showAvatarViewer, setShowAvatarViewer] = useState(false);
  const [avatarScale, setAvatarScale] = useState(1);
  const [avatarOffsetX, setAvatarOffsetX] = useState(0);
  const [avatarOffsetY, setAvatarOffsetY] = useState(0);
  const avatarTouchRef = useRef<{
    mode: "drag" | "pinch";
    startX: number;
    startY: number;
    startOffsetX: number;
    startOffsetY: number;
    startScale: number;
    startDistance: number;
  } | null>(null);
  const lastAvatarTapRef = useRef(0);

  useEffect(() => {
    setActualMusicCount(user?.musicCount ?? 0);
    setActualFavoriteCount(user?.favoriteCount ?? 0);
  }, [user?.musicCount, user?.favoriteCount]);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      return;
    }

    let isMounted = true;

    Promise.all([
      musicApi.listMusic({ type: "my", sort: "latest", pageSize: 1 }),
      musicApi.listMusic({ type: "favorites", pageSize: 1 }),
    ])
      .then(([myMusicResult, favoriteResult]) => {
        if (!isMounted) {
          return;
        }

        setActualMusicCount(myMusicResult.pagination.total);
        setActualFavoriteCount(favoriteResult.pagination.total);
      })
      .catch(() => {
        // Keep auth-hydrated counters as fallback.
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    if (!showAvatarViewer) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowAvatarViewer(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showAvatarViewer]);

  const avatarImageUrl = user?.avatar ? resolveAvatarSrc(user.avatar) : null;

  const closeAvatarViewer = () => {
    setShowAvatarViewer(false);
    avatarTouchRef.current = null;
  };

  const openAvatarViewer = () => {
    if (!avatarImageUrl) {
      return;
    }
    setAvatarScale(1);
    setAvatarOffsetX(0);
    setAvatarOffsetY(0);
    setShowAvatarViewer(true);
  };

  const clampAvatarScale = (value: number) => Math.min(4, Math.max(1, value));

  const getTouchDistance = (touches: TouchList) => {
    if (touches.length < 2) {
      return 0;
    }

    const first = touches[0];
    const second = touches[1];
    const dx = first.clientX - second.clientX;
    const dy = first.clientY - second.clientY;
    return Math.hypot(dx, dy);
  };

  const handleAvatarTouchStart = (event: TouchEvent<HTMLImageElement>) => {
    if (!showAvatarViewer) return;

    if (event.touches.length >= 2) {
      const startDistance = getTouchDistance(event.touches);
      if (startDistance === 0) {
        return;
      }
      avatarTouchRef.current = {
        mode: "pinch",
        startX: 0,
        startY: 0,
        startOffsetX: avatarOffsetX,
        startOffsetY: avatarOffsetY,
        startScale: avatarScale,
        startDistance,
      };
      return;
    }

    if (event.touches.length === 1) {
      const touch = event.touches[0];
      avatarTouchRef.current = {
        mode: "drag",
        startX: touch.clientX,
        startY: touch.clientY,
        startOffsetX: avatarOffsetX,
        startOffsetY: avatarOffsetY,
        startScale: avatarScale,
        startDistance: 0,
      };
    }
  };

  const handleAvatarTouchMove = (event: TouchEvent<HTMLImageElement>) => {
    if (!avatarTouchRef.current || !showAvatarViewer) {
      return;
    }

    if (avatarTouchRef.current.mode === "pinch" && event.touches.length >= 2) {
      const distance = getTouchDistance(event.touches);
      if (distance === 0) return;
      const nextScale = clampAvatarScale(
        (avatarTouchRef.current.startScale * distance) / avatarTouchRef.current.startDistance
      );
      setAvatarScale(nextScale);
      return;
    }

    if (avatarTouchRef.current.mode === "drag" && event.touches.length === 1) {
      if (avatarScale <= 1) {
        return;
      }

      const touch = event.touches[0];
      const deltaX = touch.clientX - avatarTouchRef.current.startX;
      const deltaY = touch.clientY - avatarTouchRef.current.startY;
      setAvatarOffsetX(avatarTouchRef.current.startOffsetX + deltaX);
      setAvatarOffsetY(avatarTouchRef.current.startOffsetY + deltaY);
    }
  };

  const handleAvatarTouchEnd = (event: TouchEvent<HTMLImageElement>) => {
    if (event.touches.length > 0) {
      return;
    }

    const now = Date.now();
    const elapsed = now - lastAvatarTapRef.current;
    if (elapsed < 260) {
      setAvatarScale((prev) => (prev > 1 ? 1 : 2));
      setAvatarOffsetX(0);
      setAvatarOffsetY(0);
    }
    lastAvatarTapRef.current = now;
    avatarTouchRef.current = null;
  };

  const openCreatorInfo = () => {
    navigate("/profile/creator-info");
  };

  // 未登录状态
  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="w-24 h-24 bg-white rounded-3xl shadow-2xl flex items-center justify-center mx-auto mb-6">
            <span className="text-5xl">🎵</span>
          </div>
          <h2 className="text-2xl font-bold text-white mb-3">
            登录后解锁更多功能
          </h2>
          <p className="text-white/80 mb-8 max-w-sm mx-auto">
            登录后可以创作音乐、收藏喜欢的作品、关注其他创作者
          </p>
          <button
            onClick={() => navigate("/login")}
            className="px-8 py-3 bg-white text-indigo-600 rounded-full font-medium hover:shadow-xl transition-all flex items-center gap-2 mx-auto"
          >
            <LogIn className="w-5 h-5" />
            <span>登录 / 注册</span>
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="bg-white px-6 pt-8 pb-6">
        {/* User Info */}
        <div
          onClick={openCreatorInfo}
          className="w-full flex items-center gap-4 mb-6 rounded-2xl transition-colors hover:bg-gray-50 -mx-2 px-2 py-2 cursor-pointer"
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              openAvatarViewer();
            }}
            className="p-0 rounded-full"
          >
            <UserAvatar src={user.avatar} name={user.name} className="w-16 h-16" fallbackClassName="bg-indigo-100 text-indigo-700" />
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-gray-900 truncate">{user.name}</h2>
            <p className="text-sm text-gray-600 truncate">{user.bio || "情绪记录者"}</p>
          </div>
          <ChevronRight className="w-5 h-5 text-gray-300 flex-shrink-0" />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="text-center">
            <p className="text-2xl font-bold text-gray-900">{actualMusicCount}</p>
            <p className="text-xs text-gray-600">创作</p>
          </div>
          <button
            onClick={() => navigate(`/user/${currentUserId}/followers`)}
            className="text-center hover:bg-gray-50 rounded-lg transition-colors"
          >
            <p className="text-2xl font-bold text-gray-900">{user.followersCount}</p>
            <p className="text-xs text-gray-600">粉丝</p>
          </button>
          <button
            onClick={() => navigate(`/user/${currentUserId}/following`)}
            className="text-center hover:bg-gray-50 rounded-lg transition-colors"
          >
            <p className="text-2xl font-bold text-gray-900">{user.followingCount}</p>
            <p className="text-xs text-gray-600">关注</p>
          </button>
        </div>

        {/* 灵感值卡片 */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => navigate("/credits/tasks")}
          className="bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl p-5 mb-6 cursor-pointer hover:shadow-lg transition-shadow"
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-5 h-5 text-white" />
                <span className="text-sm text-white/80">灵感值</span>
              </div>
              <p className="text-3xl font-bold text-white">{totalCredits}</p>
            </div>
            <div className="flex items-center gap-2 text-white/90">
              <span className="text-sm">查看获取方式</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-white/20">
            <p className="text-xs text-white/70">
              创作音乐消耗{getCreateMusicCost()}个灵感值 · 今日已用 {usedToday}/{getDailySpendLimit()}
            </p>
          </div>
        </motion.div>

        {/* Settings Menu */}
        <div className="space-y-2">
          <button 
            onClick={() => navigate("/profile/music/created")}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                <MusicIcon className="w-4 h-4 text-indigo-600" />
              </div>
              <span className="text-sm font-medium text-gray-900">我的创作</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <Shield className="w-3 h-3 text-indigo-600" />
                <span className="text-sm text-indigo-600 font-medium">
                  {user.certifiedCount}/{actualMusicCount}
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
          </button>

          <button 
            onClick={() => navigate("/profile/music/favorited")}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-rose-100 rounded-lg flex items-center justify-center">
                <Star className="w-4 h-4 text-rose-600" />
              </div>
              <span className="text-sm font-medium text-gray-900">我的收藏</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">{actualFavoriteCount}</span>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
          </button>

          <button 
            onClick={() => navigate(`/user/${currentUserId}/following`)}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                <UserCheck className="w-4 h-4 text-purple-600" />
              </div>
              <span className="text-sm font-medium text-gray-900">我的关注</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">{user.followingCount}</span>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
          </button>

          <button 
            onClick={() => navigate(`/user/${currentUserId}/followers`)}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <span className="text-sm font-medium text-gray-900">我的粉丝</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">{user.followersCount}</span>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
          </button>

          <button 
            onClick={() => navigate("/profile/copyright")}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                <Shield className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-900">版权管理</span>
                <span className="text-xs px-2 py-0.5 bg-indigo-600 text-white rounded-full">
                  高级
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400" />
          </button>

          <button
            type="button"
            onClick={() => {
              navigate("/about");
            }}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                <Info className="w-4 h-4 text-gray-600" />
              </div>
              <span className="text-sm font-medium text-gray-900">关于</span>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400" />
          </button>

          {/* 登出按钮 */}
          <button
            onClick={() => {
              setShowLogoutConfirm(true);
            }}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl hover:bg-red-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                <LogOut className="w-4 h-4 text-red-600" />
              </div>
              <span className="text-sm font-medium text-red-600">退出登录</span>
            </div>
          </button>

          {/* 删除账号按钮 */}
          <button
            onClick={deleteAccount}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl hover:bg-red-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                <Trash2 className="w-4 h-4 text-red-600" />
              </div>
              <span className="text-sm font-medium text-red-600">删除账号</span>
            </div>
          </button>
        </div>
        <ConfirmDialog
          open={showLogoutConfirm}
          onOpenChange={setShowLogoutConfirm}
          title="确定要退出登录吗？"
          description="退出后将清除本地登录状态，若需再次创作和收藏请重新登录。"
          confirmLabel="退出登录"
          cancelLabel="取消"
          confirmVariant="destructive"
          onConfirm={() => {
            setShowLogoutConfirm(false);
            logout();
            navigate("/");
          }}
        />
      </div>

      {showAvatarViewer && avatarImageUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={closeAvatarViewer}
        >
          <button
            onClick={(event) => {
              event.stopPropagation();
              closeAvatarViewer();
            }}
            className="absolute right-4 top-4 z-10 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white"
            aria-label="关闭头像预览"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={avatarImageUrl}
            alt={user.name || "头像"}
            style={{
              touchAction: "none",
              transform: `translate(${avatarOffsetX}px, ${avatarOffsetY}px) scale(${avatarScale})`,
              transformOrigin: "center center",
              cursor: avatarScale > 1 ? "grab" : "zoom-in",
            }}
            className="max-h-[88vh] max-w-[88vw] object-contain touch-none select-none"
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => {
              event.stopPropagation();
              setAvatarScale((prev) => (prev > 1 ? 1 : 2));
              setAvatarOffsetX(0);
              setAvatarOffsetY(0);
            }}
            onTouchStart={handleAvatarTouchStart}
            onTouchMove={handleAvatarTouchMove}
            onTouchEnd={handleAvatarTouchEnd}
            onTouchCancel={() => {
              avatarTouchRef.current = null;
            }}
          />
        </div>
      )}
    </div>
  );
}
