import { useEffect, useRef, useState, useMemo } from "react";
import { FrontendMusic, resolveMusicGradientStyle } from "../config/adapters";
import { RecentResonator } from "../services/api";
import { Sparkles } from "lucide-react";
import QRCode from "qrcode";
import { UserAvatar } from "./UserAvatar";
import { normalizeShareUrl, buildPublicUrl } from "../services/share";

interface ShareCardProps {
  music: FrontendMusic;
  resonators?: RecentResonator[];
  onReady?: (element: HTMLDivElement) => void;
}

export function ShareCard({ music, resonators, onReady }: ShareCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const backgroundStyle = resolveMusicGradientStyle({
    emotionColor: music.emotionColor,
    moodSceneId: music.moodSceneId,
    emotionType: music.emotionType,
    themeConfig: music.themeConfig,
    tags: music.tags,
  });

  // 生成二维码
  useEffect(() => {
    let cancelled = false;
    const generateQR = async () => {
      try {
        // 优先使用 shareLink，否则用音乐详情页地址
        const url = music.shareLink
          ? normalizeShareUrl(music.shareLink)
          : buildPublicUrl(`/music/${music.id}`);

        if (!url || cancelled) {
          return;
        }
        const qr = await QRCode.toDataURL(url, {
          width: 200,
          margin: 1,
          color: {
            dark: "#000000",
            light: "#FFFFFF",
          },
        });
        if (!cancelled) {
          setQrCodeUrl(qr);
        }
      } catch (err) {
        console.error("Failed to generate QR code:", err);
      }
    };

    generateQR();
    return () => { cancelled = true; };
  }, [music.id, music.shareLink]);

  // 通知父组件卡片已准备好
  useEffect(() => {
    if (cardRef.current && qrCodeUrl && onReady) {
      setTimeout(() => {
        onReady(cardRef.current!);
      }, 100);
    }
  }, [qrCodeUrl, onReady]);

  // 粒子装饰 - 基于 music.id 固定位置，确保预览和截图一致
  const particles = useMemo(() => {
    let seed = 0;
    for (let i = 0; i < music.id.length; i++) {
      seed = ((seed << 5) - seed + music.id.charCodeAt(i)) | 0;
    }
    const seededRandom = () => {
      seed = (seed * 16807 + 0) % 2147483647;
      return (seed & 0x7fffffff) / 0x7fffffff;
    };
    return Array.from({ length: 20 }, (_, i) => ({
      id: i,
      size: seededRandom() * 4 + 2,
      x: seededRandom() * 100,
      y: seededRandom() * 100,
      opacity: seededRandom() * 0.3 + 0.1,
    }));
  }, [music.id]);

  const ParticleDecoration = () => (
    <div className="absolute inset-0 overflow-hidden">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute rounded-full bg-white"
          style={{
            width: `${p.size}px`,
            height: `${p.size}px`,
            left: `${p.x}%`,
            top: `${p.y}%`,
            opacity: p.opacity,
          }}
        />
      ))}
    </div>
  );

  // 取最多 5 个真实共鸣用户
  const displayResonators = resonators?.slice(0, 5) ?? [];

  return (
    <div
      ref={cardRef}
      className="w-[750px] h-[1334px] relative overflow-hidden"
      style={{
        backgroundImage: backgroundStyle.backgroundImage,
        backgroundColor: "#111827",
      }}
    >
      {/* 粒子装饰 */}
      <ParticleDecoration />

      {/* 顶部光效 */}
      <div
        className="absolute top-0 left-0 right-0 h-1/3"
        style={{
          backgroundImage: "linear-gradient(to bottom, rgba(255, 255, 255, 0.2), transparent)",
        }}
      />

      {/* 主内容容器 */}
      <div className="relative z-10 h-full flex flex-col p-16">
        {/* Header - 左上角作者，右上角共鸣人数 */}
        <div className="flex items-start justify-between mb-12">
          {/* 左上角：作者信息 */}
          <div className="flex items-center gap-4">
            <UserAvatar
              src={music.authorAvatar}
              name={music.author}
              className="w-16 h-16 border-[3px] border-white/50"
              fallbackClassName="bg-white text-indigo-700"
            />
            <div>
              <p className="text-white/80 text-lg mb-1">创作者</p>
              <p className="text-white text-2xl font-semibold">{music.author}</p>
              <p className="text-white/70 text-lg mt-1">{music.duration}s</p>
            </div>
          </div>

          {/* 右上角：共鸣人数和头像叠加 */}
          <div className="flex flex-col items-end gap-2">
            {/* 共鸣文字 */}
            {music.resonanceCount > 0 && (
              <div className="px-5 py-2 bg-white/25 backdrop-blur-xl rounded-full">
                <p className="text-white text-lg font-medium">
                  {music.resonanceCount}人有同样的心情
                </p>
              </div>
            )}
            {/* 头像叠加 */}
            {displayResonators.length > 0 && (
              <div className="flex items-center">
                {displayResonators.map((resonator, index) => (
                  <div
                    key={resonator.id}
                    style={{ marginLeft: index === 0 ? '0' : '-8px', zIndex: 5 - index }}
                  >
                    <UserAvatar
                      src={resonator.avatar}
                      name={resonator.name}
                      className="w-12 h-12 border-2 border-white/80"
                      fallbackClassName="bg-white/30 text-white text-sm"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 音乐信息卡片 */}
        <div className="flex-1 flex flex-col justify-center mb-12">
          {/* 音波图标装饰 */}
          <div className="flex justify-center mb-12">
            <div className="flex items-end gap-3">
              {[0.4, 0.8, 0.6, 1, 0.7, 0.9, 0.5, 0.8, 0.6].map((height, i) => (
                <div
                  key={i}
                  className="w-4 bg-white/60 rounded-full"
                  style={{ height: `${height * 120}px` }}
                />
              ))}
            </div>
          </div>

          {/* 标题 */}
          <h2 className="text-white text-7xl font-bold text-center mb-8 leading-tight">
            {music.title}
          </h2>

          {/* 描述 */}
          <div className="bg-white/20 backdrop-blur-xl rounded-3xl p-10 mb-8">
            <p className="text-white/95 text-3xl text-center leading-relaxed italic">
              "{music.description}"
            </p>
          </div>

          {/* 标签 */}
          <div className="flex flex-wrap justify-center gap-4">
            {music.tags.map((tag) => (
              <span
                key={tag}
                className="px-8 py-4 bg-white/30 backdrop-blur-xl text-white text-2xl rounded-full font-medium"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Footer区域 */}
        <div className="flex items-end justify-between">
          {/* 左下角：情绪音乐 Logo（低调） */}
          <div className="flex items-center gap-3 opacity-40">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-xl rounded-xl flex items-center justify-center">
              <Sparkles className="w-7 h-7 text-white/80" />
            </div>
            <div>
              <h1 className="text-white/90 text-xl font-medium">情绪音乐</h1>
              <p className="text-white/70 text-sm">Emotion Music</p>
            </div>
          </div>

          {/* 底部居中：二维码（低调，无文字） */}
          <div className="absolute bottom-16 left-1/2 transform -translate-x-1/2">
            <div className="bg-white/15 backdrop-blur-md rounded-2xl p-4">
              {qrCodeUrl ? (
                <img
                  src={qrCodeUrl}
                  alt="QR Code"
                  className="w-32 h-32 opacity-90"
                />
              ) : (
                <div className="w-32 h-32 bg-gray-200/20 animate-pulse rounded-xl" />
              )}
            </div>
          </div>
        </div>

        {/* 底部装饰线 */}
        <div
          className="absolute bottom-0 left-0 right-0 h-2"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.3), rgba(255, 255, 255, 0))",
          }}
        />
      </div>

      {/* 底部光效 */}
      <div
        className="absolute bottom-0 left-0 right-0 h-1/3 pointer-events-none"
        style={{
          backgroundImage: "linear-gradient(to top, rgba(0, 0, 0, 0.2), transparent)",
        }}
      />
    </div>
  );
}
