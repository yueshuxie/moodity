import { motion, AnimatePresence } from "motion/react";
import { X, Download, Share2, Loader2 } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { FrontendMusic } from "../config/adapters";
import { RecentResonator } from "../services/api";
import { ShareCard } from "./ShareCard";
import { toPng } from "html-to-image";
import { toast } from "sonner";
import { replaceImagesWithDataUrls, restoreImages, precacheImage } from "../services/imageCache";

interface ShareCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  music: FrontendMusic;
  resonators?: RecentResonator[];
}

export function ShareCardModal({ isOpen, onClose, music, resonators }: ShareCardModalProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const downloadLinkRef = useRef<HTMLAnchorElement>(null);

  // 重置状态 & 预缓存头像
  useEffect(() => {
    if (isOpen) {
      setGeneratedImage(null);
      setProgress(0);

      // 预加载头像图片到缓存
      if (music.authorAvatar) precacheImage(music.authorAvatar);
      resonators?.forEach((r) => {
        if (r.avatar) precacheImage(r.avatar);
      });
    }
  }, [isOpen, music.authorAvatar, resonators]);

  // 生成海报
  const generatePoster = async () => {
    if (!cardRef.current) return;

    setIsGenerating(true);
    setProgress(10);

    try {
      const progressInterval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 10, 90));
      }, 200);

      // 先将外部图片通过代理转为 data URL（使用缓存）
      const imageEntries = await replaceImagesWithDataUrls(cardRef.current);

      // 等待浏览器完成 data URL 解码
      await new Promise((r) => setTimeout(r, 200));

      const image = await toPng(cardRef.current, {
        pixelRatio: 2,
      });

      // 还原原始 src
      restoreImages(imageEntries);

      clearInterval(progressInterval);
      setProgress(100);

      setGeneratedImage(image);
    } catch (err) {
      console.error("Failed to generate poster:", err);
      toast.error("生成海报失败，请重试");
    } finally {
      setIsGenerating(false);
    }
  };

  // 下载海报
  const downloadPoster = () => {
    if (!generatedImage) return;

    const link = downloadLinkRef.current;
    if (link) {
      link.href = generatedImage;
      const safeName = music.title.replace(/[<>:"/\\|?*\s]/g, "_").slice(0, 50);
      link.download = `emotion-music-${safeName}-${Date.now()}.png`;
      link.click();
    }
  };

  // 分享海报（使用Web Share API）
  const sharePoster = async () => {
    if (!generatedImage) return;

    try {
      const response = await fetch(generatedImage);
      const blob = await response.blob();
      const safeName = music.title.replace(/[<>:"/\\|?*\s]/g, "_").slice(0, 50);
      const file = new File([blob], `emotion-music-${safeName}.png`, { type: "image/png" });

      if (navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `🎵 ${music.title}`,
          text: `💭 "${music.description}"`,
          files: [file],
        });
      } else {
        downloadPoster();
        toast.success("已保存图片，请手动分享");
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        console.error("Share failed:", err);
        toast.error("分享图片失败，请稍后重试");
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => { e.stopPropagation(); onClose(); }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
          />

          {/* Modal - 底部留出 TAB 栏空间 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed inset-x-0 top-0 bottom-16 sm:inset-4 sm:bottom-20 md:inset-8 md:bottom-24 bg-gradient-to-br from-gray-900 to-gray-800 sm:rounded-3xl z-50 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 sm:p-6 border-b border-white/10 flex-shrink-0">
              <div>
                <h3 className="text-lg sm:text-xl font-semibold text-white">分享卡片</h3>
                <p className="text-xs sm:text-sm text-gray-400 mt-1">
                  生成精美海报，分享你的心情
                </p>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); onClose(); }}
                className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition-colors"
              >
                <X className="w-6 h-6 text-white" />
              </button>
            </div>

            {/* Content - 可滚动区域 */}
            <div className="flex-1 overflow-auto p-4 sm:p-6 flex items-center justify-center">
              <div className="relative">
                {/* 预览卡片（溢出裁剪，保持清晰可读） */}
                {!generatedImage && (
                  <div
                    className="overflow-hidden rounded-2xl shadow-xl border border-white/10"
                    style={{
                      width: "280px",
                      height: `${Math.round(280 * 1334 / 750)}px`,
                    }}
                  >
                    <div
                      style={{
                        width: "750px",
                        height: "1334px",
                        transform: `scale(${280 / 750})`,
                        transformOrigin: "top left",
                      }}
                    >
                      <ShareCard
                        music={music}
                        resonators={resonators}
                        onReady={(element) => {
                          cardRef.current = element;
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* 生成的图片预览 */}
                {generatedImage && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="max-w-sm max-h-[calc(100vh-300px)]"
                  >
                    <img
                      src={generatedImage}
                      alt="分享卡片"
                      className="w-full rounded-2xl shadow-2xl"
                    />
                  </motion.div>
                )}

                {/* 生成中状态 */}
                {isGenerating && (
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center">
                    <Loader2 className="w-16 h-16 text-white animate-spin mb-4" />
                    <p className="text-white text-lg font-medium mb-2">
                      正在生成海报...
                    </p>
                    <div className="w-48 h-2 bg-white/20 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                    <p className="text-white/60 text-sm mt-2">{progress}%</p>
                  </div>
                )}
              </div>
            </div>

            {/* Actions - 固定在底部 */}
            <div className="p-4 sm:p-6 border-t border-white/10 bg-black/20 flex-shrink-0">
              {!generatedImage ? (
                <button
                  onClick={generatePoster}
                  disabled={isGenerating}
                  className="w-full py-3 sm:py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:from-gray-600 disabled:to-gray-600 text-white rounded-xl font-medium text-lg transition-all shadow-lg disabled:cursor-not-allowed flex items-center justify-center gap-3"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      生成中...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      生成海报
                    </>
                  )}
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <button
                    onClick={downloadPoster}
                    className="py-3 sm:py-4 bg-white/10 hover:bg-white/20 text-white rounded-xl font-medium text-lg transition-all flex items-center justify-center gap-2"
                  >
                    <Download className="w-5 h-5" />
                    保存图片
                  </button>
                  <button
                    onClick={sharePoster}
                    className="py-3 sm:py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl font-medium text-lg transition-all shadow-lg flex items-center justify-center gap-2"
                  >
                    <Share2 className="w-5 h-5" />
                    分享
                  </button>
                </div>
              )}
            </div>
          </motion.div>

          {/* 隐藏的下载链接 */}
          <a ref={downloadLinkRef} className="hidden" />
        </>
      )}
    </AnimatePresence>
  );
}

// Sparkles icon component
function Sparkles({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3v3m0 12v3m9-9h-3M6 12H3m15.364-6.364l-2.121 2.121M8.757 15.243l-2.121 2.121m12.728 0l-2.121-2.121M8.757 8.757L6.636 6.636" />
    </svg>
  );
}
