import { useState, useEffect } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { FrontendMusic, adaptMusic } from "../config/adapters";
import { isMusicAlreadyPublishedError, musicApi, socialApi } from "../services/api";
import { MusicCard } from "../components/MusicCard";
import { ChevronLeft, Music as MusicIcon, Heart } from "lucide-react";
import { motion } from "motion/react";
import { usePlayer } from "../contexts/PlayerContext";
import { useAuth } from "../contexts/AuthContext";
import { useCredits } from "../contexts/CreditsContext";
import { toast } from "sonner";
import {
  buildMusicShareCopyText,
  extractShareToken,
  normalizeShareUrl,
} from "../services/share";
import { ConfirmDialog } from "../components/ConfirmDialog";

type MusicListCacheScope = Partial<Record<MyMusicListType, FrontendMusic[]>>;
type MyMusicListType = "created" | "favorited";

const musicListCache: Record<string, MusicListCacheScope> = {};
const MY_MUSIC_LIST_GUEST_SCOPE = "guest";

function getMyMusicListScope(userId?: string) {
  return userId || MY_MUSIC_LIST_GUEST_SCOPE;
}

function getMyMusicListScopeCache(userId?: string): MusicListCacheScope {
  const scope = getMyMusicListScope(userId);
  if (!musicListCache[scope]) {
    musicListCache[scope] = {};
  }
  return musicListCache[scope]!;
}

function getScopedMusicList(
  scopeCache: MusicListCacheScope,
  type: MyMusicListType,
) {
  return scopeCache[type] ?? [];
}

type PendingVisibilityActionType = "publish" | "unshare" | "unpublish";

interface PendingVisibilityAction {
  type: PendingVisibilityActionType;
  musicId: string;
}

export function MyMusicList() {
  const navigate = useNavigate();
  const { type } = useParams<{ type: "created" | "favorited" }>();
  const [searchParams] = useSearchParams();
  const listType: MyMusicListType = type === "favorited" ? "favorited" : "created";
  const { refreshUser, user } = useAuth();
  const cacheScope = getMyMusicListScopeCache(user?.id);
  const [musicList, setMusicList] = useState<FrontendMusic[]>([]);
  const [isLoading, setIsLoading] = useState(() => {
    const cachedList = getScopedMusicList(cacheScope, listType);
    return !cachedList.length;
  });
  const [pendingAction, setPendingAction] = useState<PendingVisibilityAction | null>(
    null,
  );
  const [isActionProcessing, setIsActionProcessing] = useState(false);
  const player = usePlayer();
  const { completeFirstShare } = useCredits();
  const isCreated = listType === "created";
  const showFirstShareHint = isCreated && searchParams.get("fromTask") === "firstShare";
  const title = isCreated ? "我的创作" : "我的收藏";
  const icon = isCreated ? <MusicIcon className="w-6 h-6" /> : <Heart className="w-6 h-6" />;
  const normalizeVisibility = (visibility?: string | null) =>
    (visibility || "").toLowerCase() as FrontendMusic["visibility"];

  useEffect(() => {
    const scopedList = getScopedMusicList(cacheScope, listType);
    if (scopedList.length > 0) {
      setMusicList(scopedList);
      setIsLoading(false);
    } else {
      setMusicList([]);
      setIsLoading(true);
    }

    let isMounted = true;

    const fetchMusic = async () => {
      try {
        const apiType = isCreated ? "my" : "favorites";
        const response = await musicApi.listMusic({
          type: apiType,
          sort: "latest",
          pageSize: 24,
        });
        const adapted = response.items.map(adaptMusic);
        if (!isMounted) {
          return;
        }
        const nextScopeCache = getMyMusicListScopeCache(user?.id);
        nextScopeCache[listType] = adapted;
        setMusicList(adapted);
      } catch (error) {
        console.error('Failed to fetch music list:', error);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };
    fetchMusic();

    return () => {
      isMounted = false;
    };
  }, [listType, type, user?.id]);

  const handleResonance = async (id: string) => {
    const target = musicList.find((music) => music.id === id);
    if (!target) return;

    try {
      if (target.isResonated) {
        await socialApi.removeResonance(id);
      } else {
        await socialApi.createResonance(id);
      }

      setMusicList((prev) =>
        prev.map((music) =>
          music.id === id
            ? {
                ...music,
                isResonated: !music.isResonated,
                resonanceCount: music.isResonated
                  ? Math.max(0, music.resonanceCount - 1)
                  : music.resonanceCount + 1,
              }
            : music
        )
      );
    } catch (error) {
      console.error('Failed to update resonance:', error);
    }
  };

  const handleFavorite = async (id: string) => {
    const target = musicList.find((music) => music.id === id);
    if (!target) return;

    try {
      if (target.isFavorited) {
        await socialApi.removeFavorite(id);
      } else {
        await socialApi.createFavorite(id);
      }

      setMusicList((prev) =>
        isCreated
          ? prev.map((music) =>
              music.id === id
                ? { ...music, isFavorited: !music.isFavorited }
                : music
            )
          : prev.filter((music) => music.id !== id)
      );
      if (isCreated) {
        const scopeCache = getMyMusicListScopeCache(user?.id);
        scopeCache.created = (scopeCache.created ?? []).map((music) =>
          music.id === id
            ? { ...music, isFavorited: !music.isFavorited }
            : music
        );
      } else {
        const scopeCache = getMyMusicListScopeCache(user?.id);
        scopeCache.favorited = (scopeCache.favorited ?? []).filter(
          (music) => music.id !== id,
        );
      }
      void refreshUser();
    } catch (error) {
      console.error('Failed to update favorite:', error);
    }
  };

  const updateCreatedCache = (
    nextList: FrontendMusic[] | ((prev: FrontendMusic[]) => FrontendMusic[]),
  ) => {
    setMusicList((prev) => {
      const resolved = typeof nextList === "function" ? nextList(prev) : nextList;
      if (listType === "created") {
        const scopeCache = getMyMusicListScopeCache(user?.id);
        scopeCache.created = resolved;
      }
      return resolved;
    });
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const success = document.execCommand("copy");
        document.body.removeChild(textarea);
        return success;
      } catch {
        return false;
      }
    }
  };

  const handleShare = async (id: string) => {
    const music = musicList.find((m) => m.id === id);
    if (!music) return;

    try {
      let shareLink = music.shareLink ? normalizeShareUrl(music.shareLink) : undefined;
      let shareToken = music.shareToken ?? extractShareToken(music.shareLink);
      let nextVisibility = music.visibility;

      if (!shareLink) {
        const result = await musicApi.createShareLink(id);
        shareLink = normalizeShareUrl(result.shareUrl);
        shareToken = result.shareToken;
        if (normalizeVisibility(music.visibility) === "private") {
          nextVisibility = "shared";
        }

        updateCreatedCache(
          musicList.map((item) =>
            item.id === id
              ? {
                  ...item,
                  visibility: nextVisibility,
                  shareLink,
                  shareToken,
                }
              : item,
          ),
        );
        if (normalizeVisibility(music.visibility) === "private") {
          await completeFirstShare();
        }
      }

      if (shareLink) {
        const copied = await copyToClipboard(
          buildMusicShareCopyText({
            title: music.title,
            description: music.description,
            shareUrl: shareLink,
          }),
        );
        if (copied) {
          toast.success("分享链接已复制");
        } else {
          toast.success("已生成分享链接");
        }
      } else {
        toast.success("已生成分享链接");
      }
    } catch (error) {
      console.error("Failed to share music:", error);
      toast.error("生成分享链接失败");
    }
  };

  const handlePublish = (id: string) => {
    const music = musicList.find((m) => m.id === id);
    if (!music) return;

    if (normalizeVisibility(music.visibility) === "public") {
      toast.message("作品已经公开到发现广场");
      return;
    }

    setPendingAction({ type: "publish", musicId: id });
  };

  const handleUnshare = (id: string) => {
    const music = musicList.find((m) => m.id === id);
    if (!music || normalizeVisibility(music.visibility) !== "shared") return;

    setPendingAction({ type: "unshare", musicId: id });
  };

  const handleUnpublish = (id: string) => {
    const music = musicList.find((m) => m.id === id);
    if (!music || normalizeVisibility(music.visibility) !== "public") return;

    setPendingAction({ type: "unpublish", musicId: id });
  };

  const executePendingAction = async () => {
    if (!pendingAction) return;

    const { type, musicId } = pendingAction;
    const music = musicList.find((m) => m.id === musicId);
    if (!music) {
      setPendingAction(null);
      return;
    }

    setIsActionProcessing(true);
    try {
      if (type === "publish") {
        await musicApi.publishMusic(musicId);

        let nextShareLink = music.shareLink
          ? normalizeShareUrl(music.shareLink)
          : undefined;
        let nextShareToken = music.shareToken ?? extractShareToken(music.shareLink);

        if (!nextShareLink) {
          try {
            const shareResult = await musicApi.createShareLink(musicId);
            nextShareLink = normalizeShareUrl(shareResult.shareUrl);
            nextShareToken = shareResult.shareToken;
          } catch {
            // Publishing should still succeed even if creating share link fails.
          }
        }

        updateCreatedCache((prev) =>
          prev.map((item) =>
            item.id === musicId
              ? {
                  ...item,
                  visibility: "public",
                  shareLink: nextShareLink,
                  shareToken: nextShareToken,
                }
              : item,
          ),
        );
        toast.success("发布成功，作品已出现在发现广场");
      } else if (type === "unshare") {
        await musicApi.unshareMusic(musicId);

        updateCreatedCache((prev) =>
          prev.map((item) =>
            item.id === musicId
              ? {
                  ...item,
                  visibility: "private",
                  shareLink: undefined,
                  shareToken: undefined,
                }
              : item,
          ),
        );
        toast.success("已取消分享链接");
      } else if (type === "unpublish") {
        await musicApi.unpublishMusic(musicId);

        updateCreatedCache((prev) =>
          prev.map((item) =>
            item.id === musicId
              ? {
                  ...item,
                  visibility: "shared",
                }
              : item,
          ),
        );
        toast.success("已取消公开，作品已从发现广场下架");
      }
    } catch (error) {
      if (type === "publish") {
        if (isMusicAlreadyPublishedError(error)) {
          let nextShareLink = music.shareLink
            ? normalizeShareUrl(music.shareLink)
            : undefined;
          let nextShareToken = music.shareToken ?? extractShareToken(music.shareLink);

          if (!nextShareLink) {
            try {
              const shareResult = await musicApi.createShareLink(musicId);
              nextShareLink = normalizeShareUrl(shareResult.shareUrl);
              nextShareToken = shareResult.shareToken;
            } catch {
              // Best effort only; public state should still be reflected locally.
            }
          }

          updateCreatedCache((prev) =>
            prev.map((item) =>
              item.id === musicId
                ? {
                    ...item,
                    visibility: "public",
                    shareLink: nextShareLink,
                    shareToken: nextShareToken,
                  }
                : item,
            ),
          );
          toast.message("作品已在发现广场，已为你同步最新状态");
          return;
        }

        console.error("Failed to publish music:", error);
        toast.error(
          error instanceof Error ? `发布失败：${error.message}` : "发布失败，请稍后重试",
        );
      } else if (type === "unshare") {
        console.error("Failed to unshare music:", error);
        toast.error(
          error instanceof Error ? `取消分享失败：${error.message}` : "取消分享失败，请稍后重试",
        );
      } else {
        console.error("Failed to unpublish music:", error);
        toast.error(
          error instanceof Error ? `取消公开失败：${error.message}` : "取消公开失败，请稍后重试",
        );
      }
    } finally {
      setPendingAction(null);
      setIsActionProcessing(false);
    }
  };

  const handleConfirmAction = (open: boolean) => {
    if (!open) {
      setPendingAction(null);
    }
  };

  const pendingActionTitle =
    pendingAction?.type === "publish"
      ? "确认发布到发现广场？"
      : pendingAction?.type === "unshare"
        ? "确认取消分享吗？"
        : "确认取消公开吗？";
  const pendingActionDescription =
    pendingAction?.type === "publish"
      ? "发布后，所有用户都能在发现页面看到你的作品。"
      : pendingAction?.type === "unshare"
        ? "取消后，原来的分享链接将失效。"
        : "取消后，作品将从发现广场下架，但分享链接仍可保留。";
  const pendingActionConfirmLabel =
    pendingAction?.type === "publish"
      ? "确认发布"
      : pendingAction?.type === "unshare"
        ? "取消分享"
        : "取消公开";

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-white px-6 py-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
          >
            <ChevronLeft className="w-6 h-6 text-gray-900" />
          </button>
          <div className="flex items-center gap-3 flex-1">
            <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
              {icon}
            </div>
            <h1 className="text-xl font-bold text-gray-900">{title}</h1>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="px-6 py-4">
        {showFirstShareHint && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3"
          >
            <p className="text-sm font-medium text-indigo-900 mb-1">首次分享任务</p>
            <p className="text-xs leading-5 text-indigo-700">
              选择一首作品后点击分享，就可以完成首次分享任务。
            </p>
          </motion.div>
        )}
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={`my-music-skeleton-${index}`}
                className="h-56 rounded-2xl bg-gray-200/70 animate-pulse"
              />
            ))}
          </div>
        ) : musicList.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {musicList.map((music, index) => (
              <MusicCard
                key={music.id}
                music={music}
                showAuthor={false}
                showVisibility={true}
                onResonance={handleResonance}
                onFavorite={handleFavorite}
                onClick={() => {
                  // 设置播放列表并跳转
                  player.setPlaylist(
                    musicList,
                    index,
                    'mine',
                    title
                  );
                  navigate('/play');
                }}
                onShare={handleShare}
                onPublish={handlePublish}
                onUnshare={handleUnshare}
                onUnpublish={handleUnpublish}
              />
            ))}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-12"
          >
            {isCreated ? (
              <MusicIcon className="w-16 h-16 text-gray-300 mb-4" />
            ) : (
              <Heart className="w-16 h-16 text-gray-300 mb-4" />
            )}
            <p className="text-gray-500">
              {isCreated ? "还没有创作的音乐" : "还没有收藏的音乐"}
            </p>
            <button
              onClick={() => navigate(isCreated ? "/create" : "/discover")}
              className="mt-4 px-6 py-2 bg-indigo-600 text-white rounded-full text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              {isCreated ? "去创作页面看看" : "去发现页面看看"}
            </button>
          </motion.div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onOpenChange={handleConfirmAction}
        title={pendingActionTitle}
        description={pendingActionDescription}
        confirmLabel={pendingActionConfirmLabel}
        isLoading={isActionProcessing}
        onConfirm={executePendingAction}
      />
    </div>
  );
}
