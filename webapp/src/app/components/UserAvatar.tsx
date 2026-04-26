import { useEffect, useState } from "react";
import { User as UserIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { API_BASE_URL } from "../services/api";
import { getCachedDataUrl, precacheImage } from "../services/imageCache";

const STORAGE_HOST_HINT = ".amazonaws.com";
const STORAGE_URL_KEY_HINTS = ["/audio/", "/images/"];

function looksLikeStorageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.host.toLowerCase();
    if (host.includes(STORAGE_HOST_HINT)) {
      return true;
    }

    const pathname = parsed.pathname.toLowerCase();
    return STORAGE_URL_KEY_HINTS.some((hint) => pathname.includes(hint));
  } catch {
    return false;
  }
}

export function resolveAvatarSrc(raw?: string | null) {
  if (typeof raw !== "string") {
    return undefined;
  }

  if (!raw) {
    return undefined;
  }

  if (raw.startsWith("data:") || raw.startsWith("blob:")) {
    return raw;
  }

  if (raw.includes("/storage/view")) {
    return raw;
  }

  if (looksLikeStorageUrl(raw)) {
    const base = API_BASE_URL.replace(/\/+$/, "");
    return `${base}/storage/view?url=${encodeURIComponent(raw)}`;
  }

  return raw;
}

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  className?: string;
  style?: React.CSSProperties;
  fallbackClassName?: string;
  fallbackStyle?: React.CSSProperties;
}

function getAvatarFallbackText(name?: string | null) {
  const trimmed = name?.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }

  return trimmed[0]?.toUpperCase() ?? null;
}

export function UserAvatar({
  src,
  name,
  className,
  style,
  fallbackClassName = "bg-indigo-100 text-indigo-700",
  fallbackStyle,
}: UserAvatarProps) {
  const fallbackText = getAvatarFallbackText(name);
  const resolvedSrc = resolveAvatarSrc(src);
  const [displaySrc, setDisplaySrc] = useState<string | undefined>(() => {
    if (!resolvedSrc) {
      return undefined;
    }
    return getCachedDataUrl(resolvedSrc) ?? resolvedSrc;
  });

  useEffect(() => {
    if (!resolvedSrc) {
      setDisplaySrc(undefined);
      return;
    }

    const cachedDataUrl = getCachedDataUrl(resolvedSrc);
    setDisplaySrc(cachedDataUrl ?? resolvedSrc);

    if (!cachedDataUrl) {
      void precacheImage(resolvedSrc);
    }
  }, [resolvedSrc]);

  return (
    <Avatar className={className} style={style}>
      <AvatarImage
        src={displaySrc}
        alt={name || "avatar"}
        className="object-cover"
        onLoad={() => {
          if (resolvedSrc) precacheImage(resolvedSrc);
        }}
      />
      <AvatarFallback delayMs={180} className={fallbackClassName} style={fallbackStyle}>
        {fallbackText ? (
          <span className="text-sm font-semibold">{fallbackText}</span>
        ) : (
          <UserIcon className="w-1/2 h-1/2" />
        )}
      </AvatarFallback>
    </Avatar>
  );
}
