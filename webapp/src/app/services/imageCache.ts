/**
 * 图片 data URL 缓存
 *
 * 外部图片（如 S3 头像）通过后端 /api/storage/proxy 代理获取，
 * 转为 data URL 后缓存到内存和 localStorage，避免 CORS 问题。
 *
 * 使用 LRU 策略，最多缓存 30 张图片。
 */

import { API_BASE_URL } from "./api";

const MAX_ENTRIES = 30;
const STORAGE_KEY = "img_data_url_cache";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CacheEntry {
  dataUrl: string;
  timestamp: number;
}

// 内存缓存（快速访问）
const memoryCache = new Map<string, CacheEntry>();

// 正在进行的请求（去重）
const pendingRequests = new Map<string, Promise<string | null>>();

// 从 localStorage 加载
function loadFromStorage(): Map<string, CacheEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    const map = new Map<string, CacheEntry>();
    for (const [k, v] of Object.entries(parsed)) {
      if (v.dataUrl && v.timestamp && Date.now() - v.timestamp < CACHE_TTL_MS) {
        map.set(k, v);
      }
    }
    return map;
  } catch {
    return new Map();
  }
}

// 保存到 localStorage
function saveToStorage() {
  try {
    const obj: Record<string, CacheEntry> = {};
    // 只保存最近 MAX_ENTRIES 条
    const entries = Array.from(memoryCache.entries());
    const toSave = entries.slice(-MAX_ENTRIES);
    for (const [k, v] of toSave) {
      obj[k] = v;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // localStorage 满了就忽略
  }
}

// 初始化：从 localStorage 恢复
function initCache() {
  if (memoryCache.size > 0) return;
  const stored = loadFromStorage();
  for (const [k, v] of stored) {
    memoryCache.set(k, v);
  }
}

// LRU 淘汰
function evictIfNeeded() {
  if (memoryCache.size <= MAX_ENTRIES) return;
  const keys = Array.from(memoryCache.keys());
  const toRemove = keys.slice(0, memoryCache.size - MAX_ENTRIES);
  for (const k of toRemove) {
    memoryCache.delete(k);
  }
}

// 判断 URL 是否是外部存储 URL（需要代理）
function isExternalStorageUrl(url: string): boolean {
  if (url.startsWith("data:") || url.startsWith("blob:")) return false;
  return url.includes(".amazonaws.com") || url.includes("/storage/");
}

// 构建代理 URL
function buildProxyUrl(originalUrl: string): string | null {
  // 已经是 storage/view 或 storage/proxy URL
  if (originalUrl.includes("/storage/proxy")) return null; // already proxy
  if (originalUrl.includes("/storage/view")) {
    // 替换 view -> proxy
    return originalUrl.replace("/storage/view", "/storage/proxy");
  }
  // S3 直链 → 通过代理
  if (originalUrl.includes(".amazonaws.com")) {
    const base = API_BASE_URL.replace(/\/+$/, "");
    return `${base}/storage/proxy?url=${encodeURIComponent(originalUrl)}`;
  }
  return null;
}

/**
 * 预缓存图片：通过后端代理获取并转为 data URL
 */
export async function precacheImage(url: string): Promise<string | null> {
  if (!url || url.startsWith("data:") || url.startsWith("blob:")) return null;

  initCache();

  // 已缓存
  const cached = memoryCache.get(url);
  if (cached) {
    return cached.dataUrl;
  }

  // 去重：如果已经在请求中，复用同一个 promise
  const pending = pendingRequests.get(url);
  if (pending) return pending;

  const promise = (async () => {
    try {
      const proxyUrl = buildProxyUrl(url);
      if (!proxyUrl) return null;

      const resp = await fetch(proxyUrl);
      if (!resp.ok) return null;

      const blob = await resp.blob();
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => resolve("");
        reader.readAsDataURL(blob);
      });

      if (!dataUrl) return null;

      // 存入缓存
      memoryCache.set(url, { dataUrl, timestamp: Date.now() });
      evictIfNeeded();
      saveToStorage();

      return dataUrl;
    } catch {
      return null;
    } finally {
      pendingRequests.delete(url);
    }
  })();

  pendingRequests.set(url, promise);
  return promise;
}

/**
 * 获取缓存的 data URL，如果没有则返回 null（不触发请求）
 */
export function getCachedDataUrl(url: string): string | null {
  if (!url || url.startsWith("data:") || url.startsWith("blob:")) return url || null;

  initCache();
  return memoryCache.get(url)?.dataUrl ?? null;
}

/**
 * 将 DOM 元素内所有外部图片替换为缓存的 data URL
 * 返回需要还原的条目列表
 */
export async function replaceImagesWithDataUrls(
  root: HTMLElement
): Promise<Array<{ el: HTMLImageElement; original: string }>> {
  const imgs = Array.from(root.querySelectorAll("img"));
  const entries: Array<{ el: HTMLImageElement; original: string }> = [];

  for (const img of imgs) {
    const src = img.src;
    if (!src || src.startsWith("data:") || src.startsWith("blob:")) continue;

    // 先检查缓存
    const cached = getCachedDataUrl(src);
    if (cached) {
      entries.push({ el: img, original: src });
      img.src = cached;
      continue;
    }

    // 没有缓存，通过代理获取
    const dataUrl = await precacheImage(src);
    if (dataUrl) {
      entries.push({ el: img, original: src });
      img.src = dataUrl;
    }
  }

  return entries;
}

/**
 * 还原图片 src
 */
export function restoreImages(entries: Array<{ el: HTMLImageElement; original: string }>) {
  for (const { el, original } of entries) {
    if (el.parentNode) {
      el.src = original;
    }
  }
}
