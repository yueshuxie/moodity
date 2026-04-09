import { User as UserIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { API_BASE_URL } from "../services/api";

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

function resolveAvatarSrc(raw?: string | null) {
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
  fallbackClassName?: string;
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
  fallbackClassName = "bg-indigo-100 text-indigo-700",
}: UserAvatarProps) {
  const fallbackText = getAvatarFallbackText(name);
  const resolvedSrc = resolveAvatarSrc(src);

  return (
    <Avatar className={className}>
      <AvatarImage src={resolvedSrc} alt={name || "avatar"} className="object-cover" />
      <AvatarFallback className={fallbackClassName}>
        {fallbackText ? (
          <span className="text-sm font-semibold">{fallbackText}</span>
        ) : (
          <UserIcon className="w-1/2 h-1/2" />
        )}
      </AvatarFallback>
    </Avatar>
  );
}
