import type { FrontendMusic } from "../config/adapters";
import type { MusicCopyrightStatus } from "./api";

const CACHE_TTL_MS = 2 * 60 * 1000;
const GUEST_COPYRIGHT_SCOPE = "guest";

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

type MusicCopyrightCacheStore = Record<string, CopyrightManagementCache | null>;
type FlowCopyrightCacheStore = Map<string, Map<string, CopyrightFlowCache>>;

const managementCache: MusicCopyrightCacheStore = {};
const flowCache: FlowCopyrightCacheStore = new Map();

function getCopyrightScope(userId?: string) {
  return userId || GUEST_COPYRIGHT_SCOPE;
}

function getScopedFlowCache(scope: string): Map<string, CopyrightFlowCache> {
  const scoped = flowCache.get(scope);
  if (!scoped) {
    const next = new Map<string, CopyrightFlowCache>();
    flowCache.set(scope, next);
    return next;
  }
  return scoped;
}

function isFresh(cachedAt: number) {
  return Date.now() - cachedAt < CACHE_TTL_MS;
}

export function getCopyrightManagementCache(
  userId?: string,
): CopyrightManagementCache | null {
  const scope = getCopyrightScope(userId);
  const scopedManagementCache = managementCache[scope];

  if (!scopedManagementCache || !isFresh(scopedManagementCache.cachedAt)) {
    return null;
  }
  return scopedManagementCache;
}

export function setCopyrightManagementCache(
  musicList: FrontendMusic[],
  statusMap: Record<string, MusicCopyrightStatus | null>,
  userId?: string,
) {
  const scope = getCopyrightScope(userId);
  managementCache[scope] = {
    musicList,
    statusMap,
    cachedAt: Date.now(),
  };
}

export function mergeCopyrightManagementStatusCache(
  statusMap: Record<string, MusicCopyrightStatus | null>,
  userId?: string,
) {
  const scope = getCopyrightScope(userId);
  const scopedManagementCache = managementCache[scope];

  if (!scopedManagementCache) {
    managementCache[scope] = {
      musicList: [],
      statusMap,
      cachedAt: Date.now(),
    };
    return;
  }

  managementCache[scope] = {
    ...scopedManagementCache,
    statusMap: {
      ...scopedManagementCache.statusMap,
      ...statusMap,
    },
    cachedAt: Date.now(),
  };
}

export function getCopyrightFlowCache(
  musicId: string,
  userId?: string,
): CopyrightFlowCache | null {
  const scope = getCopyrightScope(userId);
  const scopedFlowCache = getScopedFlowCache(scope);
  const cached = scopedFlowCache.get(musicId);

  if (!cached || !isFresh(cached.cachedAt)) {
    return null;
  }
  return cached;
}

export function setCopyrightFlowCache(
  musicId: string,
  musicTitle: string,
  status: MusicCopyrightStatus | null,
  userId?: string,
) {
  const scope = getCopyrightScope(userId);
  const scopedFlowCache = getScopedFlowCache(scope);

  scopedFlowCache.set(musicId, {
    musicTitle,
    status,
    cachedAt: Date.now(),
  });
}
