const CONFIGURED_PUBLIC_APP_URL =
  import.meta.env.VITE_PUBLIC_APP_URL ||
  import.meta.env.VITE_SHARE_BASE_URL ||
  "";

export function getAppOrigin(): string {
  if (typeof window === "undefined") {
    return "http://localhost";
  }

  return window.location.origin;
}

function getPublicAppBaseUrl(): string {
  const configured = CONFIGURED_PUBLIC_APP_URL.trim();
  if (configured) {
    return configured;
  }

  return getAppOrigin();
}

function resolveRelativeToBase(url: string, baseUrl: string): string {
  const base = new URL(baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  const relative = new URL(url, "http://local");
  const basePath = base.pathname.endsWith("/")
    ? base.pathname.slice(0, -1)
    : base.pathname;
  const finalPath =
    basePath && basePath !== "/"
      ? `${basePath}${relative.pathname}`
      : relative.pathname;

  base.pathname = finalPath;
  base.search = relative.search;
  base.hash = relative.hash;
  return base.toString();
}

export function normalizeShareUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) {
    return new URL(url).toString();
  }

  return resolveRelativeToBase(url, getPublicAppBaseUrl());
}

export function buildPublicUrl(path: string): string {
  return normalizeShareUrl(path);
}

export function getCurrentPageUrl(): string {
  if (typeof window === "undefined") {
    return "";
  }

  return buildPublicUrl(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
  );
}

export function extractShareToken(shareUrl?: string | null): string | null {
  if (!shareUrl) {
    return null;
  }

  try {
    const parsed = new URL(shareUrl, getAppOrigin());
    const queryToken = parsed.searchParams.get("shareToken");
    if (queryToken) {
      return queryToken;
    }

    const routeMatch = parsed.pathname.match(/^\/(?:share|s)\/([^/]+)$/);
    return routeMatch?.[1] ?? null;
  } catch {
    return null;
  }
}

interface MusicShareCopyPayload {
  title?: string | null;
  description?: string | null;
  shareUrl: string;
}

export function buildMusicShareCopyText({
  title,
  description,
  shareUrl,
}: MusicShareCopyPayload): string {
  const safeTitle = (title || "我的心情之歌").trim();
  const safeDescription = (description || "把这一刻的心情唱给你听").trim();

  return `🎵 ${safeTitle}\n💭 "${safeDescription}"\n\n听听我的心情～\n${shareUrl}`;
}
