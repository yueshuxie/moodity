import { useEffect, useRef, useState } from "react";
import { FrontendMusic, resolveMusicGradientStyle } from "../config/adapters";
import { Sparkles } from "lucide-react";
import QRCode from "qrcode";
import { UserAvatar } from "./UserAvatar";
import { getCurrentPageUrl, normalizeShareUrl } from "../services/share";

interface ShareCardProps {
  music: FrontendMusic;
  onReady?: (element: HTMLDivElement) => void;
}

export function ShareCard({ music, onReady }: ShareCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const backgroundStyle = resolveMusicGradientStyle({
    moodSceneId: music.moodSceneId,
    emotionType: music.emotionType,
    themeConfig: music.themeConfig,
    tags: music.tags,
  });

  // 生成二维码
  useEffect(() => {
    const generateQR = async () => {
      try {
        const url = music.shareLink
          ? normalizeShareUrl(music.shareLink)
          : getCurrentPageUrl();
        if (!url) {
          return;
        }
        const qr = await QRCode.toDataURL(url, {
          width: 200,
          margin: 1,
          color: {
            dark: "#000000",
            light: "#FFFFFF",  // 改用纯白色十六进制
          },
        });
        setQrCodeUrl(qr);
      } catch (err) {
        console.error("Failed to generate QR code:", err);
      }
    };

    generateQR();
  }, [music.id, music.shareLink]);

  // 通知父组件卡片已准备好
  useEffect(() => {
    if (cardRef.current && qrCodeUrl && onReady) {
      // 等待二维码图片加载完成
      setTimeout(() => {
        onReady(cardRef.current!);
      }, 100);
    }
  }, [qrCodeUrl, onReady]);

  // 粒子装饰
  const ParticleDecoration = () => {
    const particles = Array.from({ length: 20 }, (_, i) => ({
      id: i,
      size: Math.random() * 4 + 2,
      x: Math.random() * 100,
      y: Math.random() * 100,
      opacity: Math.random() * 0.3 + 0.1,
    }));

    return (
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
  };

  // 生成模拟的共鸣用户头像（5个叠加）
  const resonanceAvatars = [
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&h=80&fit=crop",
    "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80&h=80&fit=crop",
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop",
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&h=80&fit=crop",
    "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80&h=80&fit=crop",
  ];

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
      <div className="absolute top-0 left-0 right-0 h-1/3 bg-gradient-to-b from-white/20 to-transparent" />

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
            {/* 头像叠加 */}
            <div className="flex items-center">
              {resonanceAvatars.map((avatar, index) => (
                <img
                  key={index}
                  src={avatar}
                  alt={`共鸣用户${index + 1}`}
                  className="w-12 h-12 rounded-full border-2 border-white/80"
                  style={{
                    marginLeft: index === 0 ? '0' : '-8px',
                    zIndex: 5 - index,
                  }}
                />
              ))}
            </div>
            {/* 共鸣文字 */}
            <div className="px-5 py-2 bg-white/25 backdrop-blur-xl rounded-full">
              <p className="text-white text-lg font-medium">
                {music.resonanceCount}人有同样的心情
              </p>
            </div>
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
        <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-r from-white/0 via-white/30 to-white/0" />
      </div>

      {/* 底部光效 */}
      <div className="absolute bottom-0 left-0 right-0 h-1/3 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />
    </div>
  );
}
