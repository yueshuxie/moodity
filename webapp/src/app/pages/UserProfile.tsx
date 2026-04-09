import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { ArrowLeft, Settings, Shield } from "lucide-react";
import { MusicCard } from "../components/MusicCard";
import { FollowButton } from "../components/FollowButton";
import { UserAvatar } from "../components/UserAvatar";
import { FrontendMusic, adaptMusic } from "../config/adapters";
import { musicApi, userApi, UserPublicProfile } from "../services/api";
import { useAuth } from "../contexts/AuthContext";

export function UserProfile() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<"creations" | "favorites">(
    "creations"
  );
  const [user, setUser] = useState<UserPublicProfile | null>(null);
  const [userMusics, setUserMusics] = useState<FrontendMusic[]>([]);
  const [userFavorites, setUserFavorites] = useState<FrontendMusic[]>([]);
  const [loading, setLoading] = useState(true);

  // 判断是否是查看自己的主页
  const isOwnProfile = userId === currentUser?.id;

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    async function fetchData() {
      setLoading(true);
      try {
        // Fetch user profile and music in parallel
        const [profile, musicResult] = await Promise.all([
          userApi.getUserProfile(userId!),
          musicApi.listMusic({ type: "discover" }).catch(() => ({
            items: [],
            pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0, hasMore: false },
          })),
        ]);

        if (cancelled) return;

        setUser(profile);

        // Filter music by author and adapt
        const adapted = musicResult.items
          .filter((m) => m.author.id === userId)
          .map(adaptMusic);
        setUserMusics(adapted);

        // Fetch favorites for own profile or public favorites
        try {
          const favResult = await musicApi.listMusic({
            type: isOwnProfile ? "favorites" : "favorites",
          });
          if (!cancelled) {
            const favAdapted = favResult.items
              .filter((m) => m.author.id === userId || isOwnProfile)
              .map(adaptMusic);
            setUserFavorites(favAdapted);
          }
        } catch {
          // Favorites may not be available for other users
          if (!cancelled) setUserFavorites([]);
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
          <UserAvatar
            src={user.avatar}
            name={user.name}
            className="w-20 h-20 border-4 border-gray-100"
          />
          {!isOwnProfile && (
            <FollowButton
              isFollowing={user.isFollowing || false}
              onToggle={(newState) => {
                console.log("Follow toggled:", newState);
              }}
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
            <p className="text-xl font-bold">{user.musicCount}</p>
            <p className="text-sm text-gray-500">创作</p>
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
            {isOwnProfile ? "我的创作" : "TA的创作"}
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
        {displayMusics.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 mb-2">
              {activeTab === "creations" ? "还没有创作" : "还没有收藏"}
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
            {displayMusics.map((music) => (
              <MusicCard
                key={music.id}
                music={music}
                onClick={() => navigate(`/music/${music.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
