import { useNavigate, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { FollowButton } from "../components/FollowButton";
import { UserAvatar } from "../components/UserAvatar";
import { userApi, socialApi, UserPublicProfile } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export function FollowList() {
  const { userId, type } = useParams<{ userId: string; type: string }>();
  const navigate = useNavigate();
  const { user: currentUser, refreshUser } = useAuth();

  const isFollowingList = type === "following";
  const title = isFollowingList ? "关注" : "粉丝";

  const [users, setUsers] = useState<UserPublicProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;

    const fetchList = async () => {
      setIsLoading(true);
      try {
        const response = isFollowingList
          ? await userApi.getFollowing(userId)
          : await userApi.getFollowers(userId);
        const normalized = response.items.map((item) => ({
          ...item,
          isFollowing:
            isFollowingList && currentUser?.id === userId ? true : item.isFollowing,
        }));
        setUsers(normalized);
      } catch {
        setUsers([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchList();
  }, [userId, isFollowingList, currentUser?.id]);

  const handleFollowToggle = async (targetUserId: string, newState: boolean) => {
    if (!currentUser || targetUserId === currentUser.id) {
      return;
    }

    const previousUsers = users;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === targetUserId ? { ...u, isFollowing: newState } : u
      )
    );

    try {
      if (newState) {
        await socialApi.createFollow(targetUserId);
      } else {
        await socialApi.removeFollow(targetUserId);
      }

      if (isFollowingList && !newState) {
        setUsers((prev) => prev.filter((u) => u.id !== targetUserId));
      }

      await refreshUser();
      toast.success(newState ? "已关注该用户" : "已取消关注该用户");
    } catch (error) {
      setUsers(previousUsers);
      toast.error((error as Error).message || "关注失败，请稍后重试");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white sticky top-0 z-10 shadow-sm">
        <div className="flex items-center px-4 py-3">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 mr-2"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-xl font-semibold">{title}</h1>
        </div>
      </div>

      {/* User List */}
      <div className="bg-white mt-2">
        {isLoading ? (
          <div className="text-center py-12">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-400">加载中...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400">
              {isFollowingList ? "还没有关注任何人" : "还没有粉丝"}
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {users.map((u) => (
              <div
                key={u.id}
                className="px-4 py-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  {/* Left: Avatar and Info */}
                  <div
                    className="flex items-center gap-3 flex-1 cursor-pointer"
                    onClick={() => navigate(`/user/${u.id}`)}
                  >
                    <UserAvatar
                      src={u.avatar}
                      name={u.name}
                      className="w-12 h-12"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-900 truncate">
                        {u.name}
                      </h3>
                      {u.bio && (
                        <p className="text-sm text-gray-500 truncate">
                          {u.bio}
                        </p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-gray-400 mt-1">
                        <span>{u.musicCount || 0} 创作</span>
                        <span>{u.followersCount || 0} 粉丝</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Follow Button */}
                  {u.id !== currentUser?.id && (
                    <FollowButton
                      isFollowing={u.isFollowing || false}
                      userId={u.id}
                      onToggle={(newState) => handleFollowToggle(u.id, newState)}
                      size="sm"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
