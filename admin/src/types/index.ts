// 用户角色
export type UserRole = 'user' | 'admin';

// 用户信息
export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  role: UserRole;
  musicCount: number;
  certifiedCount: number;
  favoriteCount: number;
  followersCount: number;
  followingCount: number;
  createdAt?: string;
  isActive?: boolean;
}

// 认证响应
export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
}

// 分页信息
export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

// 分页响应
export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

// 音乐
export interface Music {
  id: string;
  title: string;
  description: string;
  lyrics?: string | null;
  tags: string[];
  emotionType: string;
  emotionLabel: string;
  scenePreset: string;
  sceneLabel: string;
  style: string;
  moodSceneId?: string | null;
  generationPrompt?: string | null;
  generationConfig?: Record<string, unknown>;
  duration: number;
  audioUrl: string;
  visibility: 'Public' | 'Private' | 'Shared';
  isCertified: boolean;
  resonanceCount: number;
  favoriteCount: number;
  playCount: number;
  author: {
    id: string;
    name: string;
    avatar: string;
  };
  createdAt: string;
}

export interface AdminMusicDetail {
  id: string;
  title: string;
  description: string;
  lyrics?: string | null;
  tags?: string[];
  audioUrl?: string | null;
  visibility: 'Public' | 'Private' | 'Shared';
  moderationStatus: string;
  provider?: string | null;
  duration?: number | null;
  resonanceCount?: number;
  favoriteCount?: number;
  playCount?: number;
  emotionType?: string | null;
  scenePreset?: string | null;
  style?: string | null;
  moodSceneId?: string | null;
  generationPrompt?: string | null;
  resolvedConfig?: Record<string, unknown> | null;
  aiInputs?: {
    llmPackageInput?: {
      provider: string;
      systemPrompt: string;
      userPrompt: string;
    } | null;
    llmPackageOutput?: {
      prompts?: string;
      tags?: string;
      lyrics: string;
    } | null;
    promptOptimizationLlmInput?: {
      provider: string;
      systemPrompt: string;
      userPrompt: string;
    } | null;
    lyricsGenerationLlmInput?: {
      provider: string;
      systemPrompt: string;
      userPrompt: string;
    } | null;
    minimaxFinalInput?: {
      prompt: string;
      lyrics: string;
    } | null;
  } | null;
  themeId?: string | null;
  themeVersion?: number | null;
  visualSeed?: number | null;
  particleType?: string | null;
  isCertified?: boolean;
  certificateId?: string | null;
  generationJobId?: string | null;
  generationCost?: number | string | null;
  author?: {
    id: string;
    name: string;
    email?: string;
  } | null;
  createdAt: string;
  updatedAt?: string;
  publishedAt?: string | null;
}

export interface AdminMoodScene {
  id: string;
  code: string;
  enabled: boolean;
  displayOrder: number;
  emoji?: string | null;
  names: {
    zh: string;
    en: string;
  };
  descriptions: {
    zh?: string;
    en?: string;
  };
  defaults: Record<string, unknown>;
  musicParams: Record<string, unknown>;
  metadata: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminPresetOption {
  id: string;
  category: 'emotion' | 'scene' | 'style' | 'instrument' | 'tempo' | 'weather' | 'time_of_day';
  code: string;
  enabled: boolean;
  displayOrder: number;
  icon?: string | null;
  names: {
    zh: string;
    en: string;
  };
  descriptions: {
    zh?: string;
    en?: string;
  };
  themeId?: string | null;
  themeVersion?: number | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  gradientDirection?: string | null;
  particleType?: string | null;
  metadata: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

// 举报
export interface Report {
  id: string;
  reporterId: string;
  targetType: 'music' | 'user' | 'comment';
  targetId: string;
  reason: string;
  status: 'pending' | 'reviewing' | 'resolved' | 'dismissed';
  createdAt: string;
}

// 生成任务
export interface GenerationJob {
  id: string;
  userId: string;
  status: 'queued' | 'generating' | 'uploading' | 'succeeded' | 'failed';
  errorMessage?: string;
  createdAt: string;
}

// 版权任务
export interface CopyrightJob {
  id: string;
  musicId: string;
  userId: string;
  walletAddress: string;
  status: 'claim_requested' | 'processing' | 'claimed' | 'anchored' | 'failed';
  claimTxHash?: string | null;
  relayProvider?: 'local' | 'otsless' | null;
  relayMethod?: 'claim' | 'publish' | null;
  relayJobId?: string | null;
  relayStatus?: string | null;
  relayErrorCode?: string | null;
  relayErrorMessage?: string | null;
  relayLastSyncedAt?: string | null;
  publishTxHash?: string | null;
  publishRelayProvider?: 'local' | 'otsless' | null;
  publishRelayJobId?: string | null;
  publishRelayStatus?: string | null;
  publishRelayErrorCode?: string | null;
  publishRelayErrorMessage?: string | null;
  publishRelayLastSyncedAt?: string | null;
  publishedAt?: string | null;
  batchId?: string | null;
  certificateId?: string | null;
  errorMessage?: string | null;
  user?: {
    id: string;
    name: string;
    email: string;
  } | null;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string | null;
}

// 审计日志
export interface AuditLog {
  id: string;
  adminId: string;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string;
  createdAt: string;
}

// 仪表盘统计
export interface DashboardStats {
  totalUsers: number;
  totalMusics: number;
  totalReports: number;
  pendingReports: number;
  totalGenerationJobs: number;
  failedJobs: number;
}

// 成本统计
export interface CostOverview {
  totalCalls: number;
  totalCost: number;
  currency: string;
}

export interface DailyCost {
  date: string;
  calls: number;
  cost: number;
}

export interface ProviderCost {
  provider: string;
  calls: number;
  cost: number;
  percentage: number;
}

// 灵感值规则
export interface CreditRule {
  code: string;
  name: string;
  amount: number;
  type: 'reward' | 'spend' | 'limit';
  description: string;
  isActive: boolean;
  updatedAt: string;
}
