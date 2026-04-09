import { useNavigate, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { FollowButton } from "../components/FollowButton";
import { UserAvatar } from "../components/UserAvatar";
import { userApi, UserPublicProfile } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { useState, useEffect } from "react";

export function FollowList() {
  const { userId, type } = useParams<{ userId: string; type: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();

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
        setUsers(response.items);
      } catch {
        setUsers([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchList();
  }, [userId, isFollowingList]);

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
                        <span>{u.musicCount} 创作</span>
                        <span>{u.followersCount} 粉丝</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Follow Button */}
                  {u.id !== currentUser?.id && (
                    <FollowButton
                      isFollowing={u.isFollowing || false}
                      onToggle={(newState) => {
                        console.log(
                          `${newState ? "Followed" : "Unfollowed"} user:`,
                          u.id
                        );
                      }}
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
