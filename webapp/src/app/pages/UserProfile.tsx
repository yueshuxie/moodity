import { useEffect, useRef, useState } from "react";
import type { TouchEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { ArrowLeft, Settings, Shield, X } from "lucide-react";
import { MusicCard } from "../components/MusicCard";
import { FollowButton } from "../components/FollowButton";
import { resolveAvatarSrc, UserAvatar } from "../components/UserAvatar";
import { FrontendMusic, adaptMusic } from "../config/adapters";
import { musicApi, socialApi, userApi, UserPublicProfile } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { usePlayer } from "../contexts/PlayerContext";
import { toast } from "sonner";

export function UserProfile() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user: currentUser, refreshUser } = useAuth();
  const { setPlaylist } = usePlayer();
  const [activeTab, setActiveTab] = useState<"creations" | "favorites">(
    "creations"
  );
  const [user, setUser] = useState<UserPublicProfile | null>(null);
  const [userMusics, setUserMusics] = useState<FrontendMusic[]>([]);
  const [userFavorites, setUserFavorites] = useState<FrontendMusic[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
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

  // 判断是否是查看自己的主页
  const isOwnProfile = userId === currentUser?.id;

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    async function fetchData() {
      setLoading(true);
      try {
        // 并行加载：用户资料 + 用户音乐
        const [profile, musicResult] = await Promise.all([
          userApi.getUserProfile(userId!),
          musicApi.listMusic({
            type: isOwnProfile ? 'my' : 'discover',
            authorId: isOwnProfile ? undefined : userId,
            pageSize: 50,
          }).catch(() => ({
            items: [],
            pagination: { page: 1, pageSize: 50, total: 0, totalPages: 0, hasMore: false },
          })),
        ]);

        if (cancelled) return;

        setUser(profile);
        setIsFollowing(profile.isFollowing ?? false);

        // 服务端已按 authorId 过滤，直接使用
        setUserMusics(musicResult.items.map(adaptMusic));

        // 加载收藏（仅自己的）
        if (isOwnProfile) {
          try {
            const favResult = await musicApi.listMusic({ type: 'favorites' });
            if (!cancelled) {
              setUserFavorites(favResult.items.map(adaptMusic));
            }
          } catch {
            if (!cancelled) setUserFavorites([]);
          }
        } else {
          setUserFavorites([]);
        }
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [userId, isOwnProfile]);

  useEffect(() => {
    if (!showAvatarViewer) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeAvatarViewer();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showAvatarViewer]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-500">加载中...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-gray-500 mb-4">用户不存在</p>
          <button
            onClick={() => navigate(-1)}
            className="text-indigo-600 hover:text-indigo-700"
          >
            返回
          </button>
        </div>
      </div>
    );
  }

  const displayMusics =
    activeTab === "creations" ? userMusics : userFavorites;
  const publicMusicCount = userMusics.length;
  const playlistTitle =
    activeTab === "creations"
      ? isOwnProfile
        ? "我的公开作品"
        : "TA的公开作品"
      : isOwnProfile
        ? "我的收藏"
        : "TA的收藏";
  const creationsTabLabel = "公开作品";
  const creationsHint = isOwnProfile
    ? "这里展示已公开到发现广场的作品，仅通过分享链接访问的作品不会显示在这里。"
    : "这里展示 TA 已公开到发现广场的作品，仅通过分享链接访问的作品不会显示在这里。";
  const creationsEmptyText = isOwnProfile ? "还没有公开作品" : "TA 还没有公开作品";

  const handleFollowToggle = async (newState: boolean) => {
    if (!user || !currentUser || user.id === currentUser.id) {
      return;
    }

    const oldFollowersCount = user.followersCount;

    setIsFollowing(newState);
    setUser((prev) =>
      prev
        ? {
            ...prev,
            isFollowing: newState,
            followersCount: Math.max(0, prev.followersCount + (newState ? 1 : -1)),
          }
        : prev
    );

    try {
      if (newState) {
        await socialApi.createFollow(user.id);
      } else {
        await socialApi.removeFollow(user.id);
      }

      await refreshUser();
      toast.success(newState ? "已关注该用户" : "已取消关注该用户");
    } catch (error) {
      setIsFollowing(!newState);
      setUser((prev) =>
        prev
          ? {
              ...prev,
              isFollowing: !newState,
              followersCount: oldFollowersCount,
            }
          : prev
      );
      toast.error((error as Error).message || "关注失败，请稍后重试");
    }
  };

  const avatarImageUrl = user?.avatar ? resolveAvatarSrc(user.avatar) : null;

  const resetAvatarView = () => {
    setAvatarScale(1);
    setAvatarOffsetX(0);
    setAvatarOffsetY(0);
  };

  const openAvatarViewer = () => {
    if (!avatarImageUrl) {
      return;
    }
    resetAvatarView();
    setShowAvatarViewer(true);
  };

  const closeAvatarViewer = () => {
    setShowAvatarViewer(false);
    avatarTouchRef.current = null;
  };

  const toggleAvatarZoom = () => {
    if (!avatarImageUrl) return;
    setAvatarScale((prev) => (prev > 1 ? 1 : 2));
    setAvatarOffsetX(0);
    setAvatarOffsetY(0);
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
    if (!showAvatarViewer) {
      return;
    }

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
      if (distance === 0) {
        return;
      }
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
        toggleAvatarZoom();
    }
    lastAvatarTapRef.current = now;
    avatarTouchRef.current = null;
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-white sticky top-0 z-10 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          {isOwnProfile && (
            <button
              onClick={() => navigate("/profile")}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100"
            >
              <Settings className="w-6 h-6" />
            </button>
          )}
        </div>
      </div>

      {/* User Info Section */}
      <div className="bg-white px-6 py-6 mb-4">
        {/* Avatar and Follow Button */}
        <div className="flex items-start justify-between mb-4">
          <button
            onClick={openAvatarViewer}
            className={`rounded-full p-0 ${avatarImageUrl ? "cursor-zoom-in" : "cursor-default"}`}
            disabled={!avatarImageUrl}
            aria-label={avatarImageUrl ? "查看头像" : "无可用头像"}
          >
            <UserAvatar
              src={user.avatar}
              name={user.name}
              className="w-20 h-20 border-4 border-gray-100"
            />
          </button>
          {!isOwnProfile && (
            <FollowButton
              isFollowing={isFollowing}
              userId={user.id}
              onToggle={handleFollowToggle}
              size="md"
            />
          )}
        </div>

        {/* Name and Bio */}
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-2">
            <h1 className="text-2xl font-bold">{user.name}</h1>
            {user.certifiedCount > 0 && (
              <Shield className="w-5 h-5 text-indigo-600" />
            )}
          </div>
          {user.bio && <p className="text-gray-600">{user.bio}</p>}
        </div>

        {/* Stats */}
        <div className="flex items-center gap-6">
          <div className="text-center">
            <p className="text-xl font-bold">{publicMusicCount}</p>
            <p className="text-sm text-gray-500">作品数</p>
          </div>
          <button
            onClick={() => navigate(`/user/${user.id}/followers`)}
            className="text-center hover:bg-gray-50 px-3 py-1 rounded-lg transition-colors"
          >
            <p className="text-xl font-bold">{user.followersCount}</p>
            <p className="text-sm text-gray-500">粉丝</p>
          </button>
          <button
            onClick={() => navigate(`/user/${user.id}/following`)}
            className="text-center hover:bg-gray-50 px-3 py-1 rounded-lg transition-colors"
          >
            <p className="text-xl font-bold">{user.followingCount}</p>
            <p className="text-sm text-gray-500">关注</p>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b">
        <div className="flex">
          <button
            onClick={() => setActiveTab("creations")}
            className={`flex-1 py-4 text-center font-medium transition-colors relative ${
              activeTab === "creations"
                ? "text-indigo-600"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {creationsTabLabel}
            {activeTab === "creations" && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
            )}
          </button>
          <button
            onClick={() => setActiveTab("favorites")}
            className={`flex-1 py-4 text-center font-medium transition-colors relative ${
              activeTab === "favorites"
                ? "text-indigo-600"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {isOwnProfile ? "我的收藏" : "TA的收藏"}
            {activeTab === "favorites" && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600" />
            )}
          </button>
        </div>
      </div>

      {/* Music List */}
      <div className="px-4 py-4">
        {activeTab === "creations" && (
          <p className="mb-4 rounded-2xl bg-white px-4 py-3 text-sm leading-6 text-gray-500 shadow-sm">
            {creationsHint}
          </p>
        )}
        {displayMusics.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 mb-2">
              {activeTab === "creations" ? creationsEmptyText : "还没有收藏"}
            </p>
            {isOwnProfile && activeTab === "creations" && (
              <button
                onClick={() => navigate("/create")}
                className="text-indigo-600 hover:text-indigo-700 text-sm"
              >
                去创作 →
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {displayMusics.map((music, index) => (
              <MusicCard
                key={music.id}
                music={music}
                onClick={() => {
                  setPlaylist(displayMusics, index, "default", playlistTitle);
                  navigate("/play");
                }}
              />
            ))}
          </div>
        )}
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
            className="max-h-[88vh] max-w-[88vw] object-contain touch-none select-none"
            style={{
              touchAction: "none",
              transform: `translate(${avatarOffsetX}px, ${avatarOffsetY}px) scale(${avatarScale})`,
              transformOrigin: "center center",
              cursor: avatarScale > 1 ? "grab" : "zoom-in",
            }}
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => {
              event.stopPropagation();
              toggleAvatarZoom();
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
