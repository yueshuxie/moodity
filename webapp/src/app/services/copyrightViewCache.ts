import type { FrontendMusic } from "../config/adapters";
import type { MusicCopyrightStatus } from "./api";

const CACHE_TTL_MS = 2 * 60 * 1000;

type CopyrightManagementCache = {
  musicList: FrontendMusic[];
  statusMap: Record<string, MusicCopyrightStatus | null>;
  cachedAt: number;
};

type CopyrightFlowCache = {
  musicTitle: string;
  status: MusicCopyrightStatus | null;
  cachedAt: number;
};

let managementCache: CopyrightManagementCache | null = null;
const flowCache = new Map<string, CopyrightFlowCache>();

function isFresh(cachedAt: number) {
  return Date.now() - cachedAt < CACHE_TTL_MS;
}

export function getCopyrightManagementCache(): CopyrightManagementCache | null {
  if (!managementCache || !isFresh(managementCache.cachedAt)) {
    return null;
  }
  return managementCache;
}

export function setCopyrightManagementCache(
  musicList: FrontendMusic[],
  statusMap: Record<string, MusicCopyrightStatus | null>,
) {
  managementCache = {
    musicList,
    statusMap,
    cachedAt: Date.now(),
  };
}

export function mergeCopyrightManagementStatusCache(
  statusMap: Record<string, MusicCopyrightStatus | null>,
) {
  if (!managementCache) {
    managementCache = {
      musicList: [],
      statusMap,
      cachedAt: Date.now(),
    };
    return;
  }

  managementCache = {
    ...managementCache,
    statusMap: {
      ...managementCache.statusMap,
      ...statusMap,
    },
    cachedAt: Date.now(),
  };
}

export function getCopyrightFlowCache(musicId: string): CopyrightFlowCache | null {
  const cached = flowCache.get(musicId);
  if (!cached || !isFresh(cached.cachedAt)) {
    return null;
  }
  return cached;
}

export function setCopyrightFlowCache(
  musicId: string,
  musicTitle: string,
  status: MusicCopyrightStatus | null,
) {
  flowCache.set(musicId, {
    musicTitle,
    status,
    cachedAt: Date.now(),
  });
}
