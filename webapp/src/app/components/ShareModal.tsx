import { motion, AnimatePresence } from "motion/react";
import { X, Link2, Download, ShieldCheck, Globe, ImageIcon } from "lucide-react";
import { useEffect, useState, type MouseEvent, type TouchEvent } from "react";
import { FrontendMusic, resolveMusicGradientStyle } from "../config/adapters";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router";
import {
  copyrightApi,
  isMusicAlreadyPublishedError,
  musicApi,
  MusicCopyrightStatus,
} from "../services/api";
import {
  getCopyrightStatusMeta,
  resolveCopyrightDisplayStatus,
} from "../services/copyrightStatus";
import {
  buildMusicShareCopyText,
  buildPublicUrl,
  extractShareToken,
  normalizeShareUrl,
} from "../services/share";
import { toast } from "sonner";
import { useCredits } from "../contexts/CreditsContext";
import { ConfirmDialog } from "./ConfirmDialog";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  music: FrontendMusic;
  onOpenCardGenerator?: () => void;
  onMusicUpdate?: (updates: Partial<FrontendMusic>) => void;
}

function truncateText(value: string | null | undefined, maxLength: number) {
  if (!value) return "";
  return value.length > maxLength ? `${value.slice(0, maxLength)}...` : value;
}

let copyrightFlowPrefetchPromise: Promise<unknown> | null = null;

function prefetchCopyrightFlowRoute() {
  if (!copyrightFlowPrefetchPromise) {
    copyrightFlowPrefetchPromise = import("../pages/CopyrightFlowRoute").catch(() => undefined);
  }

  return copyrightFlowPrefetchPromise;
}

export function ShareModal({
  isOpen,
  onClose,
  music,
  onOpenCardGenerator,
  onMusicUpdate,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [copyrightInfo, setCopyrightInfo] = useState<MusicCopyrightStatus | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [isPreparingShareUrl, setIsPreparingShareUrl] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isDownloadConfirmOpen, setIsDownloadConfirmOpen] = useState(false);
  const [isDownloadingAudio, setIsDownloadingAudio] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { completeFirstShare } = useCredits();

  // 判断是否是自己的音乐
  const isOwnMusic = music.authorId === user?.id;
  const copyrightStatus = resolveCopyrightDisplayStatus(
    copyrightInfo ?? {
      isCertified: music.isCertified,
      status: music.copyrightStatus,
    },
  );
  const copyrightMeta = getCopyrightStatusMeta(copyrightStatus);

  useEffect(() => {
    setShareUrl(music.shareLink ? normalizeShareUrl(music.shareLink) : null);
    setShareToken(music.shareToken ?? extractShareToken(music.shareLink));
    setCopied(false);
  }, [music.id, music.shareLink, music.shareToken, isOpen]);

  const stopClickPropagation = (event: MouseEvent) => {
    event.stopPropagation();
  };

  const stopTouchPropagation = (event: TouchEvent) => {
    event.stopPropagation();
  };

  const handleCloseClick = (event: MouseEvent) => {
    event.stopPropagation();
    onClose();
  };

  useEffect(() => {
    if (!isOpen || !isOwnMusic) return;

    let cancelled = false;

    void prefetchCopyrightFlowRoute();

    copyrightApi
      .getCopyrightStatus(music.id)
      .then((data) => {
        if (!cancelled) {
          setCopyrightInfo(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCopyrightInfo(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isOwnMusic, music.id]);

  const openCopyrightFlow = () => {
    navigate(`/copyright/${music.id}`, {
      state: {
        musicTitle: music.title,
        prefetchedStatus: copyrightInfo ?? null,
      },
    });
    onClose();
  };

  const shareText = (shareUrlValue: string) =>
    buildMusicShareCopyText({
      title: music.title,
      description: music.description,
      shareUrl: shareUrlValue,
    });

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        return successful;
      } catch {
        return false;
      }
    }
  };

  const ensureShareUrl = async () => {
    if (shareUrl) {
      return shareUrl;
    }

    if (music.shareLink) {
      const normalized = normalizeShareUrl(music.shareLink);
      setShareUrl(normalized);
      setShareToken(music.shareToken ?? extractShareToken(music.shareLink));
      return normalized;
    }

    // 非自己的音乐：用音乐详情页地址（公开可访问）
    if (!isOwnMusic) {
      return buildPublicUrl(`/music/${music.id}`);
    }

    setIsPreparingShareUrl(true);
    try {
      const result = await musicApi.createShareLink(music.id);
      const nextShareUrl = normalizeShareUrl(result.shareUrl);
      const nextShareToken = result.shareToken ?? extractShareToken(nextShareUrl);
      const nextVisibility = music.visibility === "private" ? "shared" : music.visibility;

      setShareUrl(nextShareUrl);
      setShareToken(nextShareToken);
      onMusicUpdate?.({
        visibility: nextVisibility,
        shareLink: nextShareUrl,
        shareToken: nextShareToken,
      });

      if (music.visibility === "private") {
        await completeFirstShare();
      }

      return nextShareUrl;
    } finally {
      setIsPreparingShareUrl(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      const resolvedShareUrl = await ensureShareUrl();
      const copiedSuccessfully = await copyToClipboard(shareText(resolvedShareUrl));

      if (!copiedSuccessfully) {
        toast.error("复制失败，请稍后重试");
        return;
      }

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success("分享链接已复制");
    } catch (error) {
      console.error("Failed to copy share link:", error);
      toast.error("生成分享链接失败");
    }
  };

  const handleShareWeChat = async () => {
    try {
      const resolvedShareUrl = await ensureShareUrl();
      const copiedSuccessfully = await copyToClipboard(shareText(resolvedShareUrl));

      if (copiedSuccessfully) {
        toast.success("已复制分享内容，请在微信中粘贴发送");
        onClose();
        return;
      }

      toast.error("复制分享内容失败，请稍后重试");
    } catch (error) {
      console.error("Failed to prepare WeChat share:", error);
      toast.error("生成分享内容失败");
    }
  };

  const handleShareWeibo = async () => {
    try {
      const resolvedShareUrl = await ensureShareUrl();
      const weiboUrl = `https://service.weibo.com/share/share.php?url=${encodeURIComponent(
        resolvedShareUrl
      )}&title=${encodeURIComponent(shareText(resolvedShareUrl))}`;
      window.open(weiboUrl, "_blank");
      onClose();
    } catch (error) {
      console.error("Failed to prepare Weibo share:", error);
      toast.error("生成分享链接失败");
    }
  };

  const handleShareQzone = async () => {
    try {
      const resolvedShareUrl = await ensureShareUrl();
      const qzoneUrl = `https://sns.qzone.qq.com/cgi-bin/qzshare/cgi_qzshare_onekey?url=${encodeURIComponent(
        resolvedShareUrl
      )}&title=${encodeURIComponent(music.title)}&summary=${encodeURIComponent(
        music.description
      )}`;
      window.open(qzoneUrl, "_blank");
      onClose();
    } catch (error) {
      console.error("Failed to prepare Qzone share:", error);
      toast.error("生成分享链接失败");
    }
  };

  const handleDownloadCard = async () => {
    try {
      await ensureShareUrl();
      if (!onOpenCardGenerator) {
        toast.error("当前页面暂不支持生成分享卡片");
        return;
      }

      onOpenCardGenerator();
      onClose();
    } catch (error) {
      console.error("Failed to prepare share card:", error);
      toast.error("生成分享卡片失败，请稍后重试");
    }
  };

  const startAudioDownload = async () => {
    setIsDownloadingAudio(true);
    try {
      const { downloadUrl } = await musicApi.getDownloadUrl(music.id);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("已开始下载音乐");
      onClose();
    } catch (error) {
      console.error("Failed to download audio:", error);
      toast.error(
        error instanceof Error ? `下载失败：${error.message}` : "下载失败，请稍后重试",
      );
    } finally {
      setIsDownloadingAudio(false);
      setIsDownloadConfirmOpen(false);
    }
  };

  const handleDownloadAudio = () => {
    if (!isOwnMusic) {
      return;
    }

    if (copyrightStatus === "unclaimed") {
      setIsDownloadConfirmOpen(true);
      return;
    }

    void startAudioDownload();
  };

  const handleGoProtectBeforeDownload = () => {
    setIsDownloadConfirmOpen(false);
    openCopyrightFlow();
  };

  const handleNativeShare = async () => {
    try {
      const resolvedShareUrl = await ensureShareUrl();

      if (navigator.share) {
        try {
          await navigator.share({
            title: music.title,
            text: shareText(resolvedShareUrl),
            url: resolvedShareUrl,
          });
          onClose();
        } catch (err) {
          if ((err as Error).name !== "AbortError") {
            console.error("Share failed:", err);
            toast.error("分享失败，请稍后重试");
          }
        }
      } else {
        const copiedSuccessfully = await copyToClipboard(shareText(resolvedShareUrl));
        if (copiedSuccessfully) {
          toast.success("已复制分享内容");
          onClose();
        } else {
          toast.error("当前浏览器不支持原生分享，且复制失败");
        }
      }
    } catch (error) {
      console.error("Failed to prepare native share:", error);
      toast.error("生成分享链接失败");
    }
  };

  const handleShareToDiscover = async () => {
    if (music.visibility === "public") {
      toast.message("作品已公开到发现广场");
      onClose();
      return;
    }

    setIsPublishing(true);
    let resolvedShareUrl: string | null = null;
    let resolvedShareToken: string | undefined;

    try {
      resolvedShareUrl = await ensureShareUrl();
      resolvedShareToken =
        shareToken ??
        music.shareToken ??
        extractShareToken(resolvedShareUrl);

      await musicApi.publishMusic(music.id);
      onMusicUpdate?.({
        visibility: "public",
        shareLink: resolvedShareUrl,
        shareToken: resolvedShareToken,
      });
      toast.success("已发布到发现广场");
      onClose();
    } catch (error) {
      if (isMusicAlreadyPublishedError(error)) {
        onMusicUpdate?.({
          visibility: "public",
          shareLink: resolvedShareUrl ?? music.shareLink,
          shareToken:
            resolvedShareToken ??
            shareToken ??
            music.shareToken ??
            extractShareToken(resolvedShareUrl ?? music.shareLink),
        });
        toast.message("作品已在发现广场，已为你同步最新状态");
        onClose();
        return;
      }

      console.error("Failed to publish music:", error);
      toast.error(
        error instanceof Error ? `发布失败：${error.message}` : "发布失败，请稍后重试",
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const shareOptions = [
    {
      id: "wechat",
      name: "微信",
      icon: "💬",
      color: "bg-green-500",
      handler: handleShareWeChat,
    },
    {
      id: "weibo",
      name: "微博",
      icon: "🔥",
      color: "bg-red-500",
      handler: handleShareWeibo,
    },
    {
      id: "qzone",
      name: "QQ空间",
      icon: "⭐",
      color: "bg-yellow-500",
      handler: handleShareQzone,
    },
    {
      id: "more",
      name: "更多",
      icon: "📤",
      color: "bg-blue-500",
      handler: handleNativeShare,
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCloseClick}
            onTouchStart={stopTouchPropagation}
            onTouchMove={stopTouchPropagation}
            onTouchEnd={stopTouchPropagation}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            onClick={stopClickPropagation}
            onTouchStart={stopTouchPropagation}
            onTouchMove={stopTouchPropagation}
            onTouchEnd={stopTouchPropagation}
            className="fixed bottom-0 left-0 right-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">分享音乐</h3>
              <button
                onClick={handleCloseClick}
                className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors"
              >
                <X className="w-5 h-5 text-gray-600" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain">
              {/* Music Preview */}
              <div
                className="mx-6 mt-4 p-4 rounded-2xl"
                style={resolveMusicGradientStyle({
                  emotionColor: music.emotionColor,
                  moodSceneId: music.moodSceneId,
                  emotionType: music.emotionType,
                  themeConfig: music.themeConfig,
                  tags: music.tags,
                })}
              >
                <p className="text-white text-sm font-medium mb-1">
                  🎵 {truncateText(music.title, 9)}
                </p>
                <p className="text-white/90 text-xs mb-2">
                  💭 "{truncateText(music.description, 18)}"
                </p>
                <div className="flex gap-2">
                  {music.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 bg-white/20 backdrop-blur-sm text-white text-xs rounded-full"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* 版权状态提示 - 只对自己的音乐显示 */}
              {isOwnMusic && (
                <div className="mx-6 mt-3">
                  {copyrightStatus === "anchored" ? (
                    <div
                      onClick={openCopyrightFlow}
                      className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl cursor-pointer transition-colors hover:bg-emerald-100/80"
                    >
                      <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <ShieldCheck className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-emerald-900">
                          已完成版权认证
                        </p>
                        <p className="text-xs text-emerald-700 mt-0.5">
                          您的作品已生成可追溯版权证明，可以放心分享
                        </p>
                      </div>
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          openCopyrightFlow();
                        }}
                        className="text-xs text-emerald-600 hover:text-emerald-700 font-medium whitespace-nowrap"
                      >
                        查看证书
                      </button>
                    </div>
                  ) : copyrightStatus === "claimed" || copyrightStatus === "processing" ? (
                    <div
                      onClick={openCopyrightFlow}
                      className="flex items-center gap-2 p-3 bg-indigo-50 border border-indigo-200 rounded-xl cursor-pointer transition-colors hover:bg-indigo-100/80"
                    >
                      <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <ShieldCheck className="w-5 h-5 text-indigo-600" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-indigo-900">
                          {copyrightMeta.label}
                        </p>
                        <p className="text-xs text-indigo-700 mt-0.5">
                          {copyrightMeta.description}
                        </p>
                      </div>
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          openCopyrightFlow();
                        }}
                        className="text-xs text-indigo-600 hover:text-indigo-700 font-medium whitespace-nowrap"
                      >
                        查看进度
                      </button>
                    </div>
                  ) : (
                    <div
                      onClick={openCopyrightFlow}
                      className="flex items-center gap-2 p-3 bg-orange-50 border border-orange-200 rounded-xl cursor-pointer transition-colors hover:bg-orange-100/80"
                    >
                      <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <ShieldCheck className="w-5 h-5 text-orange-600" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-orange-900">
                          建议开启版权保护
                        </p>
                        <p className="text-xs text-orange-700 mt-0.5">
                          建议为这首音乐生成版权声明
                        </p>
                      </div>
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          openCopyrightFlow();
                        }}
                        className="text-xs text-orange-600 hover:text-orange-700 font-medium whitespace-nowrap"
                      >
                        立即保护
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Share Options */}
              <div className="p-6">
                <p className="text-sm text-gray-600 mb-4">分享到社交平台</p>
                <div className="grid grid-cols-4 gap-4 mb-6">
                  {shareOptions.map((option) => (
                    <button
                      key={option.id}
                      onClick={option.handler}
                      className="flex flex-col items-center gap-2 group"
                    >
                      <div
                        className={`w-14 h-14 ${option.color} rounded-2xl flex items-center justify-center text-2xl shadow-lg group-hover:scale-110 transition-transform`}
                      >
                        {option.icon}
                      </div>
                      <span className="text-xs text-gray-700">{option.name}</span>
                    </button>
                  ))}
                </div>

                {/* Additional Actions */}
                <div className="space-y-2">
                  {/* Share to Discover - Only for own music */}
                  {isOwnMusic && (
                    <button
                      onClick={handleShareToDiscover}
                      disabled={isPublishing}
                      className="w-full flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl hover:from-blue-100 hover:to-indigo-100 transition-all group disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                          <Globe className="w-5 h-5 text-blue-600" />
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-medium text-gray-900">
                            {music.visibility === "public" ? "已公开到发现广场" : "分享到发现广场"}
                          </p>
                          <p className="text-xs text-blue-700">
                            {music.visibility === "public" ? "作品已被所有用户可见" : "让更多人听到您的音乐"}
                          </p>
                        </div>
                      </div>
                      {isPublishing && (
                        <span className="text-xs font-medium text-blue-600">
                          发布中...
                        </span>
                      )}
                    </button>
                  )}

                  {/* Download Card */}
                  <button
                    onClick={handleDownloadCard}
                    className="w-full flex items-center justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                        <ImageIcon className="w-5 h-5 text-purple-600" />
                      </div>
                      <div className="text-left">
                        <p className="text-sm font-medium text-gray-900">
                          生成分享卡片
                        </p>
                        <p className="text-xs text-gray-500">
                          保存精美海报到相册
                        </p>
                      </div>
                    </div>
                  </button>

                  {/* Copy Link */}
                  <button
                    onClick={handleCopyLink}
                    className="w-full flex items-center justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                        <Link2 className="w-5 h-5 text-indigo-600" />
                      </div>
                      <div className="text-left">
                        <p className="text-sm font-medium text-gray-900">
                          {copied ? "链接已复制！" : isPreparingShareUrl ? "正在生成链接..." : "复制链接"}
                        </p>
                        <p className="text-xs text-gray-500">分享到任意平台</p>
                      </div>
                    </div>
                    {copied && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="text-green-600 text-xl"
                      >
                        ✓
                      </motion.span>
                    )}
                  </button>

                  {isOwnMusic && (
                    <button
                      onClick={handleDownloadAudio}
                      disabled={isDownloadingAudio}
                      className="w-full flex items-center justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors group disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                          <Download className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div className="text-left">
                          <p className="text-sm font-medium text-gray-900">
                            {isDownloadingAudio ? "正在准备下载..." : "下载 MP3"}
                          </p>
                          <p className="text-xs text-gray-500">仅下载自己的音乐文件</p>
                        </div>
                      </div>
                    </button>
                  )}
                </div>

                {/* Bottom Safe Area */}
                <div className="h-8" />
              </div>
            </div>
          </motion.div>

          <ConfirmDialog
            open={isDownloadConfirmOpen}
            onOpenChange={setIsDownloadConfirmOpen}
            title="建议先完成版权保护"
            description="下载不会被拦截，但建议先为这首音乐生成版权声明，再对外传播或保存备份。"
            confirmLabel="直接下载"
            cancelLabel="先去保护"
            isLoading={isDownloadingAudio}
            onCancel={handleGoProtectBeforeDownload}
            onConfirm={startAudioDownload}
          />
        </>
      )}
    </AnimatePresence>
  );
}
