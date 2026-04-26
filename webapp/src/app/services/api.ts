/**
 * API Client Service - Unified API layer
 * Handles: base URL, JWT token management, request wrapper, error handling
 */

// API Base URL configuration
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// Token storage keys
const ACCESS_TOKEN_KEY = 'gm_access_token';
const REFRESH_TOKEN_KEY = 'gm_refresh_token';
const TOKEN_EXPIRES_KEY = 'gm_token_expires';
const REQUEST_TIMEOUT_MS = 10000;

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
}

// API Response types
export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
  timestamp: string;
}

// Auth types
export interface UserInfo {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  bio?: string;
  role?: string;
  musicCount?: number;
  certifiedCount?: number;
  favoriteCount?: number;
  followersCount?: number;
  followingCount?: number;
  creatorInfoStorageMode?: 'local_only' | 'server_encrypted';
  creatorInfoBackupUpdatedAt?: string | null;
  hasSetupCreatorInfo: boolean;
  createdAt?: string;
}

export interface UserProfileUpdatePayload {
  name?: string;
  avatar?: string;
  bio?: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: UserInfo;
}

export interface SendVerificationCodeResult {
  success: boolean;
  code?: string;
  message: string;
}

// Meta/Presets types
export interface PresetsMetadata {
  emotions: EmotionPreset[];
  scenes: ScenePreset[];
  styles: StylePreset[];
  instruments: InstrumentPreset[];
  tempos: TempoPreset[];
}

export interface EmotionPreset {
  code: string;
  label: string;
  icon?: string;
  themeConfig?: ThemeConfig;
}

export interface ScenePreset {
  code: string;
  label: string;
  icon: string;
  emoji?: string;
}

export interface StylePreset {
  code: string;
  label: string;
  icon?: string;
  emoji?: string;
}

export interface InstrumentPreset {
  code: string;
  label: string;
  icon?: string;
  emoji?: string;
}

export interface TempoPreset {
  code: string;
  label: string;
  icon: string;
  emoji?: string;
}

export interface ThemeConfig {
  themeId?: string;
  themeVersion?: number;
  primaryColor: string;
  secondaryColor: string;
  gradientDirection:
    | 'to-br'
    | 'to-tr'
    | 'to-tl'
    | 'to-bl'
    | 'to-r'
    | 'to-l'
    | 'to-t'
    | 'to-b'
    | '45deg'
    | '90deg'
    | '135deg'
    | '180deg';
  particleType: string;
}

export interface MoodScene {
  code: string;
  name: string;
  emoji: string;
  description: string;
  defaults: {
    emotion?: string;
    emotionType?: string;
    scene?: string;
    scenePreset?: string;
    style: string;
    instrument?: string;
    instruments?: string[];
    tempo: string;
    weather?: string;
    timeOfDay?: string;
    activity?: string;
    location?: string;
    duration?: number;
    lyricLanguage?: 'zh' | 'en';
  };
}

export interface MoodScenesResponse {
  version: string;
  minAppVersion: string;
  lastUpdated: string;
  locale: string;
  items: MoodScene[];
}

export interface WeatherContextResponse {
  provider: string;
  weatherCode: 'sunny' | 'rainy' | 'cloudy' | 'snowy' | string;
  weatherLabel: string;
  weatherDescription: string;
  weatherIcon: string;
  timeOfDayCode: 'morning' | 'afternoon' | 'evening' | 'late_night' | string;
  timeOfDayLabel: string;
  locationName: string;
  latitude: number;
  longitude: number;
  temperatureC?: number;
  isFallback: boolean;
}

// Music types
export interface MusicAuthor {
  id: string;
  name: string;
  avatar?: string;
}

export interface Music {
  id: string;
  title: string;
  description?: string;
  generationPrompt?: string;
  lyrics?: string;
  tags: string[];
  emotionType?: string;
  emotionLabel?: string;
  scenePreset?: string;
  sceneLabel?: string;
  style?: string;
  moodSceneId?: string;
  author: MusicAuthor;
  createdAt: string;
  duration: number;
  audioUrl: string;
  visibility: 'private' | 'shared' | 'public';
  isCertified: boolean;
  certificateId?: string;
  resonanceCount: number;
  favoriteCount: number;
  playCount: number;
  isResonated: boolean;
  isFavorited: boolean;
  themeConfig?: ThemeConfig;
  generationConfig?: MusicGenerationConfig;
  publishedAt?: string;
  shareUrl?: string;
  shareLink?: string;
  shareToken?: string;
}

export interface MusicGenerationConfig {
  style?: string;
  instruments?: string[];
  vocalStyle?: string;
  tempo?: string;
  duration?: number;
  bpm?: number;
  key?: string;
  mode?: 'major' | 'minor';
  energy?: number;
}

export interface RecentResonator {
  id: string;
  name: string;
  avatar?: string | null;
  resonatedAt: string;
}

export interface MusicGenerationJob {
  jobId: string;
  status: 'pending' | 'processing' | 'succeeded' | 'failed';
  statusMessage?: string;
  progress?: number;
  musicUrl?: string;
  errorMessage?: string;
  music?: Music;
  createdAt?: string;
  completedAt?: string;
}

export interface AdvancedConfig {
  style?: string;
  instruments?: string[];
  vocalStyle?: string;
  tempo?: string;
  duration?: number;
  bpm?: number;
  key?: string;
  mode?: 'major' | 'minor';
  energy?: number;
  complexity?: number;
  moodWeight?: number;
  lyrics?: string;
  weather?: string;
  timeOfDay?: string;
  activity?: string;
  location?: string;
  lyricLanguage?: 'zh' | 'en';
  seed?: number;
  numberOfSteps?: number;
  scheduler?: 'euler' | 'heun';
  guidanceType?: 'apg' | 'cfg' | 'cfg_star';
  granularityScale?: number;
  guidanceScale?: number;
  guidanceInterval?: number;
  guidanceIntervalDecay?: number;
  minGuidanceScale?: number;
  tagGuidanceScale?: number;
  lyricGuidanceScale?: number;
  sampleRate?: number;
  bitrate?: number;
  audioFormat?: 'mp3' | 'wav';
}

export interface CreateMusicGenerationRequest {
  prompt: string;
  moodSceneId?: string;
  emotionTag?: string;
  scenePreset?: string;
  advancedConfig?: AdvancedConfig;
}

// Copyright types
export interface CopyrightClaimJob {
  id?: string;
  jobId?: string;
  ruid?: string;
  status: 'claim_requested' | 'processing' | 'claimed' | 'anchored' | 'failed';
  message?: string;
  claimantAddress?: string;
  publishAddress?: string;
  txHash?: string;
  claimTxHash?: string;
  publishTxHash?: string;
  certificateId?: string;
  error?: string;
  errorMessage?: string;
}

export interface MusicCopyrightStatus {
  jobId?: string;
  isCertified: boolean;
  ruid?: string;
  status?: 'claim_requested' | 'processing' | 'claimed' | 'anchored' | 'failed';
  claimantAddress?: string;
  publishAddress?: string;
  walletAddress?: string;
  txHash?: string;
  claimTxHash?: string;
  certificateId?: string;
  claimedAt?: string;
  createdAt?: string;
  metadataHash?: string;
}

export interface EIP712Challenge {
  challengeId: string;
  domain: {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: string;
  };
  types: Record<string, Array<{ name: string; type: string }>>;
  primaryType: string;
  value: Record<string, unknown>;
}

// Credits types
export interface UserCredits {
  userId: string;
  totalCredits: number;
  usedToday: number;
  lastLoginDate: string;
  referralCode: string;
  referredBy?: string;
  referredByCode?: string | null;
  referredUsers: string[];
  tasks: {
    dailyLogin: string | null;
    referralCodeUsed: boolean;
    copyrightRegistered: boolean;
    firstShare: boolean;
  };
}

export interface CreditHistoryItem {
  id: string;
  changeType: 'earn' | 'spend';
  amount: number;
  reason: string;
  description?: string;
  createdAt: string;
}

export interface CreditTask {
  id: string;
  code?: string;
  name: string;
  description: string;
  reward: number;
  completed: boolean;
  canClaim: boolean;
}

// User types
export interface UserPublicProfile {
  id: string;
  name: string;
  avatar?: string;
  bio?: string;
  musicCount: number;
  certifiedCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing?: boolean;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export interface FollowListResponse {
  items: UserPublicProfile[];
  pagination: PaginationMeta;
}

// Wallet Vault types
export interface CreatorIdentityVault {
  schemaVersion: string;
  identityHash?: string;
  payloadChecksum: string;
  encryptedPayload: string;
}

export interface VaultStatus {
  enabled: boolean;
  storageMode?: 'local_only' | 'server_encrypted';
  hasBackup: boolean;
  schemaVersion?: string;
  identityHash?: string;
  payloadChecksum?: string;
  updatedAt?: string;
}

// ==================== Token Management ====================

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken: string, expiresIn: number): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  const expiresAt = Date.now() + expiresIn * 1000;
  localStorage.setItem(TOKEN_EXPIRES_KEY, expiresAt.toString());
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(TOKEN_EXPIRES_KEY);
}

export function isTokenExpired(): boolean {
  const expiresAt = localStorage.getItem(TOKEN_EXPIRES_KEY);
  if (!expiresAt) return true;
  return Date.now() >= parseInt(expiresAt, 10) - 60000; // 1 min buffer
}

// ==================== Request Wrapper ====================

async function request<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const { timeoutMs, ...fetchOptions } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept-Language': 'zh-CN',
    ...((fetchOptions.headers as Record<string, string>) || {}),
  };

  // Add auth token if available
  const token = getAccessToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = fetchOptions.signal ? null : new AbortController();
  const actualTimeoutMs = timeoutMs ?? REQUEST_TIMEOUT_MS;
  const timeoutId = controller
    ? window.setTimeout(() => controller.abort(), actualTimeoutMs)
    : null;

  let response: Response;
  try {
    response = await fetch(url, {
      ...fetchOptions,
      headers,
      signal: fetchOptions.signal || controller?.signal,
    });
  } catch (error) {
    if (timeoutId) {
      window.clearTimeout(timeoutId);
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('请求超时，请重试', 408);
    }

    throw new ApiError('网络连接失败，请重试', 0);
  }

  if (timeoutId) {
    window.clearTimeout(timeoutId);
  }

  const isAuthEndpoint =
    endpoint.startsWith('/auth/login') ||
    endpoint.startsWith('/auth/register') ||
    endpoint.startsWith('/auth/send-verification-code') ||
    endpoint.startsWith('/auth/verify-code') ||
    endpoint.startsWith('/auth/refresh');

  // Handle 401 - try to refresh token only for protected non-auth endpoints
  if (response.status === 401 && !isAuthEndpoint && getRefreshToken()) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      // Retry the request
      headers['Authorization'] = `Bearer ${getAccessToken()}`;
      const retryResponse = await fetch(url, {
        ...fetchOptions,
        headers,
      });
      return handleResponse<T>(retryResponse);
    }
  }

  return handleResponse<T>(response);
}

export async function uploadFile(file: File): Promise<{ key: string; url: string; cdnUrl: string }> {
  const token = getAccessToken();

  if (!token) {
    throw new ApiError("未登录", 401);
  }

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/storage/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({})) as ApiResponse<{
    key: string;
    url: string;
    cdnUrl: string;
  }>;

  if (!response.ok) {
    throw new ApiError(
      data && typeof data === "object" ? (data as { message?: string }).message || `HTTP ${response.status}` : `HTTP ${response.status}`,
      response.status,
      (data as ApiResponse<never>)?.code,
    );
  }

  if (data.code !== 0 && data.code !== 200) {
    throw new ApiError(
      data.message || "文件上传失败",
      response.status || 500,
      data.code,
    );
  }

  return data.data;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(
      error.message || `HTTP ${response.status}`,
      response.status,
      error.code
    );
  }

  const result: ApiResponse<T> = await response.json();

  if (result.code !== 0 && result.code !== 200) {
    throw new ApiError(result.message, result.code);
  }

  return result.data;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public code?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function isMusicAlreadyPublishedError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.statusCode === 400 &&
    typeof error.message === "string" &&
    error.message.includes("音乐已发布")
  );
}

// ==================== Token Refresh ====================

async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        clearTokens();
      }
      return false;
    }

    const result: ApiResponse<{ accessToken: string; expiresIn: number }> = await response.json();
    if (result.code === 0 || result.code === 200) {
      localStorage.setItem(ACCESS_TOKEN_KEY, result.data.accessToken);
      const expiresAt = Date.now() + result.data.expiresIn * 1000;
      localStorage.setItem(TOKEN_EXPIRES_KEY, expiresAt.toString());
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// ==================== Auth API ====================

export const authApi = {
  sendVerificationCode: (email: string, purpose?: string) =>
    request<SendVerificationCodeResult>('/auth/send-verification-code', {
      method: 'POST',
      body: JSON.stringify({ email, purpose }),
    }),

  verifyCode: (email: string, code: string, purpose?: string) =>
    request<{ valid: boolean }>('/auth/verify-code', {
      method: 'POST',
      body: JSON.stringify({ email, code, purpose }),
    }),

  register: (data: {
    name: string;
    email: string;
    password: string;
    verificationCode: string;
    referralCode?: string;
  }) => request<AuthResult>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
    timeoutMs: 30000,
  }),

  login: (email: string, password: string) =>
    request<AuthResult>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: (refreshToken: string) =>
    request<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),

  refresh: (refreshToken: string) =>
    request<{ accessToken: string; expiresIn: number }>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),

  getMe: () => request<UserInfo>('/auth/me'),

  deleteAccount: () => request<void>('/auth/account', { method: 'DELETE' }),
};

// ==================== Meta/Presets API ====================

export const metaApi = {
  getEmotions: () =>
    request<{ emotions: EmotionPreset[] }>('/meta/emotions'),

  getScenes: () =>
    request<{ scenes: ScenePreset[] }>('/meta/scenes'),

  getPresets: () =>
    request<PresetsMetadata>('/meta/presets'),

  getMoodScenes: () =>
    request<MoodScenesResponse>('/meta/mood-scenes'),

  getWeatherContext: (
    lat: number,
    lon: number,
    options?: { lang?: 'zh' | 'en'; provider?: 'auto' | 'weatherapi' | 'openweather' },
  ) => {
    const query = new URLSearchParams();
    query.set('lat', lat.toString());
    query.set('lon', lon.toString());

    if (options?.lang) {
      query.set('lang', options.lang);
    }

    if (options?.provider) {
      query.set('provider', options.provider);
    }

    return request<WeatherContextResponse>(`/meta/weather?${query}`);
  },
};

// ==================== Music API ====================

export const musicApi = {
  createGeneration: (data: CreateMusicGenerationRequest) =>
    request<MusicGenerationJob>('/music-generations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getGenerationJob: (jobId: string) =>
    request<MusicGenerationJob>(`/music-generations/${jobId}`),

  listMusic: (
    params?: {
      type?: 'discover' | 'my' | 'favorites';
      sort?: 'recommended' | 'hot' | 'latest' | 'resonance';
      emotionTag?: string;
      search?: string;
      authorId?: string;
      page?: number;
      pageSize?: number;
    },
    requestOptions?: Pick<RequestOptions, 'timeoutMs'>
  ) => {
    const query = new URLSearchParams();
    if (params?.type) query.set('type', params.type);
    if (params?.sort) query.set('sort', params.sort);
    if (params?.emotionTag) query.set('emotionTag', params.emotionTag);
    if (params?.search) query.set('search', params.search);
    if (params?.authorId) query.set('authorId', params.authorId);
    if (params?.page) query.set('page', params.page.toString());
    if (params?.pageSize) query.set('pageSize', params.pageSize.toString());
    return request<{ items: Music[]; pagination: PaginationMeta }>(`/musics?${query}`, {
      method: 'GET',
      ...requestOptions,
    });
  },

  getMusic: (id: string, shareToken?: string) => {
    const query = shareToken ? `?shareToken=${shareToken}` : '';
    return request<Music>(`/musics/${id}${query}`);
  },

  reportPlay: (id: string, data?: { shareToken?: string }) =>
    request<{ message: string; playCount: number }>(`/musics/${id}/play`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    }),

  getDownloadUrl: (id: string) =>
    request<{ downloadUrl: string }>(`/musics/${id}/download`, {
      method: 'GET',
    }),

  deleteMusic: (id: string) =>
    request<void>(`/musics/${id}`, { method: 'DELETE' }),

  createShareLink: (id: string, data?: { expiresAt?: string; maxViews?: number }) =>
    request<{ shareToken: string; shareUrl: string }>(`/musics/${id}/share-links`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    }),

  publishMusic: (id: string) =>
    request<void>(`/musics/${id}/publish`, { method: 'POST' }),

  unpublishMusic: (id: string) =>
    request<void>(`/musics/${id}/unpublish`, { method: 'POST' }),

  unshareMusic: (id: string) =>
    request<void>(`/musics/${id}/unshare`, { method: 'POST' }),

  getSharedMusic: (token: string) =>
    request<Music>(`/share/${token}`),
};

// ==================== Social API ====================

export const socialApi = {
  createResonance: (musicId: string) =>
    request<{ message: string }>(`/musics/${musicId}/resonances`, {
      method: 'POST',
      timeoutMs: 30000,
    }),

  removeResonance: (musicId: string) =>
    request<{ message: string }>(`/musics/${musicId}/resonances`, {
      method: 'DELETE',
      timeoutMs: 30000,
    }),

  createFavorite: (musicId: string) =>
    request<{ message: string }>(`/musics/${musicId}/favorites`, {
      method: 'POST',
    }),

  removeFavorite: (musicId: string) =>
    request<{ message: string }>(`/musics/${musicId}/favorites`, {
      method: 'DELETE',
    }),

  getRecentResonators: (musicId: string, limit = 6) =>
    request<{ items: RecentResonator[] }>(`/musics/${musicId}/resonators?limit=${limit}`, {
      timeoutMs: 15000,
    }),

  createFollow: (userId: string) =>
    request<{ message: string }>(`/users/${userId}/follow`, {
      method: 'POST',
    }),

  removeFollow: (userId: string) =>
    request<{ message: string }>(`/users/${userId}/follow`, {
      method: 'DELETE',
    }),
};

// ==================== Copyright API ====================

export const copyrightApi = {
  prepareWalletBinding: (walletAddress: string) =>
    request<{ walletAddress: string; message: string; nonce: string }>('/wallet-bindings/prepare', {
      method: 'POST',
      body: JSON.stringify({ walletAddress }),
    }),

  bindWallet: (walletAddress: string, signature: string) =>
    request<{ walletAddress: string; boundAt: string }>('/wallet-bindings', {
      method: 'POST',
      body: JSON.stringify({ walletAddress, signature }),
    }),

  getWalletBinding: () =>
    request<{ walletAddress?: string; isBound: boolean; boundAt?: string }>('/me/wallet-binding'),

  prepareCopyrightClaim: (
    musicId: string,
    walletAddress: string,
    puid?: string,
    schemaVersion?: string,
  ) =>
    request<EIP712Challenge>(`/musics/${musicId}/copyright-claims/prepare`, {
      method: 'POST',
      body: JSON.stringify({ walletAddress, puid, schemaVersion }),
    }),

  submitCopyrightClaim: (
    musicId: string,
    challengeId: string,
    walletAddress: string,
    signature: string,
    signingMethod?: 'plugin' | 'embedded' | 'walletconnect',
    providerName?: string,
  ) =>
    request<CopyrightClaimJob>(`/musics/${musicId}/copyright-claims`, {
      method: 'POST',
      body: JSON.stringify({ challengeId, walletAddress, signature, signingMethod, providerName }),
    }),

  getCopyrightStatus: (musicId: string) =>
    request<MusicCopyrightStatus>(`/musics/${musicId}/copyright`),

  getCopyrightJob: (jobId: string) =>
    request<CopyrightClaimJob>(`/copyright-jobs/${jobId}`),

  prepareCopyrightPublish: (musicId: string, walletAddress: string) =>
    request<EIP712Challenge>(`/musics/${musicId}/copyright-publishes/prepare`, {
      method: 'POST',
      body: JSON.stringify({ walletAddress }),
    }),

  submitCopyrightPublish: (
    musicId: string,
    challengeId: string,
    walletAddress: string,
    signature: string,
    signingMethod?: 'plugin' | 'embedded' | 'walletconnect',
    providerName?: string,
  ) =>
    request<CopyrightClaimJob>(`/musics/${musicId}/copyright-publishes`, {
      method: 'POST',
      body: JSON.stringify({ challengeId, walletAddress, signature, signingMethod, providerName }),
    }),

  checkConflicts: (auid: string) =>
    request<{
      hasConflict: boolean;
      conflicts?: Array<{
        auid: string;
        musicId: string;
        claimedBy: string;
        claimedAt: string;
      }>;
    }>(`/copyright-conflicts?auid=${auid}`),
};

// ==================== Credits API ====================

export const creditsApi = {
  getRules: () =>
    request<{ rules: unknown[]; grouped: unknown }>('/credits/rules'),

  getCredits: () =>
    request<UserCredits>('/credits'),

  getMyCode: () =>
    request<{ code: string; expiresAt: string }>('/credits/my-code'),

  applyCode: (code: string, ipAddress?: string) =>
    request<{ credits: number; message: string }>('/credits/apply-code', {
      method: 'POST',
      body: JSON.stringify({ code, ipAddress }),
    }),

  claimDailyLogin: () =>
    request<{ credits: number; message: string }>('/credits/daily-login', {
      method: 'POST',
    }),

  getHistory: (page?: number, pageSize?: number) => {
    const query = new URLSearchParams();
    if (page) query.set('page', page.toString());
    if (pageSize) query.set('pageSize', pageSize.toString());
    return request<{ items: CreditHistoryItem[]; pagination: PaginationMeta }>(`/credits/history?${query}`);
  },

  getTasks: () =>
    request<CreditTask[] | { items: CreditTask[] }>('/credits/tasks'),

  getReferralStats: () =>
    request<{
      referralCode: string;
      totalInvited: number;
      totalEarned: number;
      inviteeReward: number;
      inviterReward: number;
    }>('/credits/referral-stats'),
};

// ==================== User API ====================

export const userApi = {
  getMe: () => request<UserInfo>('/users/me'),

  updateProfile: async (payload: UserProfileUpdatePayload) => {
    const candidates = [
      { endpoint: '/users/me', method: 'PUT' as const },
      { endpoint: '/users/me', method: 'PATCH' as const },
      { endpoint: '/users/me/profile', method: 'PUT' as const },
      { endpoint: '/users/me/profile', method: 'PATCH' as const },
    ];

    for (const { endpoint, method } of candidates) {
      try {
        return await request<UserInfo>(endpoint, {
          method,
          body: JSON.stringify(payload),
        });
      } catch (error) {
        if (error instanceof ApiError) {
          const isMethodNotAllowedOrMissing =
            error.statusCode === 404 || error.statusCode === 405;

          if (isMethodNotAllowedOrMissing) {
            continue;
          }
        }

        throw error;
      }
    }

    throw new ApiError(
      '当前后端未提供用户资料更新能力，请检查后端版本是否支持 /users/me 更新接口',
      404,
    );
  },

  updateCreatorInfoStorage: (storageMode: 'local_only' | 'server_encrypted') =>
    request<void>('/users/me/creator-info-storage', {
      method: 'PUT',
      body: JSON.stringify({ storageMode }),
    }),

  getCreatorIdentityVault: () =>
    request<VaultStatus>('/users/me/creator-identity-vault'),

  upsertCreatorIdentityVault: (data: CreatorIdentityVault) =>
    request<VaultStatus>('/users/me/creator-identity-vault', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  recoverCreatorIdentityVault: () =>
    request<{ encryptedPayload: string }>('/users/me/creator-identity-vault/recover', {
      method: 'POST',
    }),

  deleteCreatorIdentityVault: () =>
    request<void>('/users/me/creator-identity-vault', { method: 'DELETE' }),

  getUserProfile: (userId: string) =>
    request<UserPublicProfile>(`/users/${userId}`),

  getFollowers: (userId: string, page?: number, pageSize?: number) => {
    const query = new URLSearchParams();
    if (page) query.set('page', page.toString());
    if (pageSize) query.set('pageSize', pageSize.toString());
    return request<FollowListResponse>(`/users/${userId}/followers?${query}`);
  },

  getFollowing: (userId: string, page?: number, pageSize?: number) => {
    const query = new URLSearchParams();
    if (page) query.set('page', page.toString());
    if (pageSize) query.set('pageSize', pageSize.toString());
    return request<FollowListResponse>(`/users/${userId}/following?${query}`);
  },
};

export const storageApi = {
  uploadFile,
};

// ==================== Export All ====================

export const api = {
  auth: authApi,
  meta: metaApi,
  music: musicApi,
  social: socialApi,
  copyright: copyrightApi,
  credits: creditsApi,
  user: userApi,
};

export default api;
