import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Plus, Compass, User, Play, Pause } from "lucide-react";
import { usePlayer } from "../contexts/PlayerContext";

export function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentFrontendMusic, isPlaying, playbackProgress, bufferedProgress, togglePlayback } = usePlayer();
  const [isCreateGenerating, setIsCreateGenerating] = useState(false);

  useEffect(() => {
    const handleCreateGeneratingChange = (
      event: Event
    ) => {
      const detail = (event as CustomEvent<{ active?: boolean }>).detail;
      setIsCreateGenerating(Boolean(detail?.active));
    };

    window.addEventListener(
      "gm:create-generating-change",
      handleCreateGeneratingChange as EventListener
    );

    return () => {
      window.removeEventListener(
        "gm:create-generating-change",
        handleCreateGeneratingChange as EventListener
      );
    };
  }, []);
  
  const isActive = (path: string) => {
    if (path === "/play") {
      return location.pathname === "/" || location.pathname === "/play";
    }
    return location.pathname.startsWith(path);
  };

  // Check if we're on immersive pages (play, create, or music detail)
  const isPlayPage = location.pathname === "/" || location.pathname === "/play";
  const isCreatePage = location.pathname === "/create";
  const isMusicDetailPage = location.pathname.startsWith("/music/");
  const isImmersivePage =
    isPlayPage || isCreatePage || isMusicDetailPage || isCreateGenerating;

  const navItems = [
    { path: "/create", label: "创作", icon: Plus },
    { path: "/play", label: "播放", icon: Play, dynamicIcon: true }, // 标记为动态图标
    { path: "/discover", label: "发现", icon: Compass },
    { path: "/profile", label: "我的", icon: User },
  ];

  const progressThemeColor = currentFrontendMusic?.themeConfig?.primaryColor
    || (isImmersivePage ? "rgba(255,255,255,0.95)" : "#4f46e5");
  const bufferedTrackColor = isImmersivePage
    ? "rgba(255,255,255,0.22)"
    : "rgba(79,70,229,0.18)";
  const shouldShowProgress = Boolean(currentFrontendMusic?.audioUrl);

  return (
    <nav 
      className={`fixed bottom-0 left-0 right-0 border-t z-[80] transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ${
        isImmersivePage
          ? "bg-black/38 backdrop-blur-2xl border-white/12 shadow-[0_-10px_30px_rgba(0,0,0,0.22)]" 
          : "bg-white/92 backdrop-blur-md border-gray-200 shadow-[0_-8px_24px_rgba(15,23,42,0.06)]"
      }`}
    >
      {shouldShowProgress && (
        <div className="absolute top-0 left-0 right-0 h-[3px] overflow-hidden">
          <div
            className="absolute inset-0 origin-left transition-transform duration-300 ease-out"
            style={{
              backgroundColor: bufferedTrackColor,
              transform: `scaleX(${Math.max(playbackProgress, bufferedProgress)})`,
            }}
          />
          <div
            className="absolute inset-y-0 left-0 origin-left transition-transform duration-150 ease-out shadow-[0_0_10px_rgba(255,255,255,0.18)]"
            style={{
              width: "100%",
              backgroundColor: progressThemeColor,
              transform: `scaleX(${playbackProgress})`,
            }}
          />
        </div>
      )}
      <div className="max-w-md mx-auto flex justify-around items-center h-16">
        {navItems.map((item) => {
          // 播放Tab根据播放状态显示不同图标
          const Icon = item.dynamicIcon && item.path === "/play" 
            ? (isPlaying ? Pause : Play)  // 播放时显示暂停图标，暂停时显示播放图标
            : item.icon;
          const active = isActive(item.path);
          
          const itemClassName = `flex flex-col items-center justify-center flex-1 h-full transition-colors ${
            isImmersivePage
              ? active
                ? "text-white"
                : "text-white/60"
              : active
                ? "text-indigo-600"
                : "text-gray-500"
          }`;

          const iconClassName = `w-6 h-6 mb-1 transition-all ${
            item.dynamicIcon
              ? isImmersivePage
                ? active
                  ? "fill-white drop-shadow-lg"
                  : ""
                : active
                  ? "fill-indigo-600"
                  : ""
              : isImmersivePage && active
                ? "drop-shadow-lg"
                : ""
          }`;

          const labelClassName = `text-xs font-medium ${
            isImmersivePage && active ? "drop-shadow-lg" : ""
          }`;

          if (item.path === "/play") {
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  if (active && currentFrontendMusic) {
                    togglePlayback();
                    return;
                  }
                  navigate("/play");
                }}
                className={itemClassName}
              >
                <Icon className={iconClassName} />
                <span className={labelClassName}>{item.label}</span>
              </button>
            );
          }

          return (
            <Link key={item.path} to={item.path} className={itemClassName}>
              <Icon className={iconClassName} />
              <span className={labelClassName}>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
