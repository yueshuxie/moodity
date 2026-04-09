import axios, { type AxiosInstance, AxiosError } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

type ApiEnvelope<T> = {
  code?: number;
  message?: string;
  data?: T;
  timestamp?: string;
};

type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
};

type PaginatedResponse<T> = {
  items: T[];
  pagination: PaginationMeta;
};

function unwrapApiResponse<T>(payload: T | ApiEnvelope<T>): T {
  if (
    payload &&
    typeof payload === 'object' &&
    'data' in payload &&
    'code' in payload
  ) {
    return (payload as ApiEnvelope<T>).data as T;
  }

  return payload as T;
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return fallback;
}

function normalizePagination(
  page: unknown,
  pageSize: unknown,
  total: unknown,
  totalPages?: unknown,
  hasMore?: unknown,
): PaginationMeta {
  const normalizedPage = Math.max(1, toNumber(page, 1));
  const normalizedPageSize = Math.max(1, toNumber(pageSize, 20));
  const normalizedTotal = Math.max(0, toNumber(total, 0));
  const normalizedTotalPages = Math.max(
    1,
    totalPages !== undefined
      ? toNumber(totalPages, 1)
      : Math.ceil(normalizedTotal / normalizedPageSize) || 1,
  );

  return {
    page: normalizedPage,
    pageSize: normalizedPageSize,
    total: normalizedTotal,
    totalPages: normalizedTotalPages,
    hasMore:
      typeof hasMore === 'boolean'
        ? hasMore
        : normalizedPage * normalizedPageSize < normalizedTotal,
  };
}

function normalizePaginatedResponse<T = any>(
  payload: any,
): PaginatedResponse<T> & Record<string, unknown> {
  const items = Array.isArray(payload?.items) ? payload.items : [];

  if (payload?.pagination) {
    return {
      ...payload,
      items,
      pagination: normalizePagination(
        payload.pagination.page,
        payload.pagination.pageSize,
        payload.pagination.total,
        payload.pagination.totalPages,
        payload.pagination.hasMore,
      ),
    };
  }

  return {
    ...payload,
    items,
    pagination: normalizePagination(
      payload?.page,
      payload?.pageSize,
      payload?.total,
    ),
  };
}

function normalizeDashboardStats(payload: any) {
  const pendingReports = toNumber(
    payload?.pendingReports ?? payload?.reports?.pending,
    0,
  );

  return {
    totalUsers: toNumber(payload?.totalUsers ?? payload?.users?.total, 0),
    totalMusics: toNumber(payload?.totalMusics ?? payload?.musics?.total, 0),
    pendingReports,
    totalReports: toNumber(
      payload?.totalReports ?? payload?.reports?.total,
      pendingReports,
    ),
    totalGenerationJobs: toNumber(
      payload?.totalGenerationJobs ?? payload?.generationJobs?.total,
      0,
    ),
    failedJobs: toNumber(
      payload?.failedJobs ?? payload?.generationJobs?.failedToday,
      0,
    ),
  };
}

function normalizeCostOverview(payload: any) {
  return {
    ...payload,
    totalCalls: toNumber(payload?.totalCalls ?? payload?.totalJobs, 0),
    totalCost: toNumber(payload?.totalCost, 0),
  };
}

function normalizeDailyCost(payload: any) {
  const items = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.items)
      ? payload.items
      : [];

  return {
    items: items.map((item: any) => ({
      ...item,
      calls: toNumber(item?.calls ?? item?.totalJobs, 0),
      cost: toNumber(item?.cost ?? item?.totalCost, 0),
    })),
  };
}

function normalizeProviderCost(payload: any) {
  const items = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.items)
      ? payload.items
      : [];

  const totalCost = items.reduce(
    (sum: number, item: any) => sum + toNumber(item?.cost ?? item?.totalCost, 0),
    0,
  );

  return {
    items: items.map((item: any) => {
      const cost = toNumber(item?.cost ?? item?.totalCost, 0);
      return {
        ...item,
        calls: toNumber(item?.calls ?? item?.totalJobs, 0),
        cost,
        percentage:
          totalCost > 0
            ? Math.round((cost / totalCost) * 1000) / 10
            : toNumber(item?.percentage, 0),
      };
    }),
  };
}

class ApiService {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // 请求拦截器 - 添加 Token
    this.client.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('accessToken');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // 响应拦截器 - 处理 401
    this.client.interceptors.response.use(
      (response) => {
        response.data = unwrapApiResponse(response.data);
        return response;
      },
      async (error: AxiosError) => {
        if (error.response?.status === 401) {
          // Token 过期，尝试刷新
          const refreshToken = localStorage.getItem('refreshToken');
          if (refreshToken && error.config) {
            try {
              const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
                refreshToken,
              });
              const data = unwrapApiResponse(response.data);
              localStorage.setItem('accessToken', data.accessToken);
              error.config.headers.Authorization = `Bearer ${data.accessToken}`;
              return this.client.request(error.config);
            } catch {
              // 刷新失败，清除登录状态
              localStorage.removeItem('accessToken');
              localStorage.removeItem('refreshToken');
              localStorage.removeItem('user');
              window.location.href = '/login';
            }
          } else {
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      }
    );
  }

  get client_() {
    return this.client;
  }

  // 认证
  async login(email: string, password: string) {
    const { data } = await this.client.post('/auth/login', { email, password });
    return data;
  }

  async logout(refreshToken: string) {
    const { data } = await this.client.post('/auth/logout', { refreshToken });
    return data;
  }

  async getCurrentUser() {
    const { data } = await this.client.get('/auth/me');
    return data;
  }

  // 仪表盘
  async getDashboardStats() {
    const { data } = await this.client.get('/admin/dashboard/stats');
    return normalizeDashboardStats(data);
  }

  // 用户管理
  async getUsers(params: { page?: number; pageSize?: number; search?: string }) {
    const { data } = await this.client.get('/admin/users', { params });
    return normalizePaginatedResponse(data);
  }

  async banUser(userId: string, reason: string) {
    const { data } = await this.client.post(`/admin/users/${userId}/ban`, { reason });
    return data;
  }

  async unbanUser(userId: string, reason: string) {
    const { data } = await this.client.post(`/admin/users/${userId}/unban`, { reason });
    return data;
  }

  // 音乐管理
  async getMusics(params: { page?: number; pageSize?: number; search?: string }) {
    const { data } = await this.client.get('/admin/musics', { params });
    return normalizePaginatedResponse(data);
  }

  async getMusicDetail(musicId: string) {
    const { data } = await this.client.get(`/admin/musics/${musicId}`);
    return data;
  }

  async getMoodScenes(params: { page?: number; pageSize?: number; search?: string; enabled?: boolean }) {
    const { data } = await this.client.get('/admin/mood-scenes', { params });
    return normalizePaginatedResponse(data);
  }

  async getPresetOptions(params: {
    page?: number;
    pageSize?: number;
    category?: 'emotion' | 'scene' | 'style' | 'instrument' | 'tempo' | 'weather' | 'time_of_day';
    search?: string;
    enabled?: boolean;
  }) {
    const { data } = await this.client.get('/admin/preset-options', { params });
    return normalizePaginatedResponse(data);
  }

  async getPresetOptionDetail(presetOptionId: string) {
    const { data } = await this.client.get(`/admin/preset-options/${presetOptionId}`);
    return data;
  }

  async createPresetOption(payload: {
    category: 'emotion' | 'scene' | 'style' | 'instrument' | 'tempo' | 'weather' | 'time_of_day';
    code: string;
    enabled?: boolean;
    displayOrder?: number;
    icon?: string;
    names: Record<string, string>;
    descriptions?: Record<string, string>;
    themeId?: string;
    themeVersion?: number;
    primaryColor?: string;
    secondaryColor?: string;
    gradientDirection?: string;
    particleType?: string;
    metadata?: Record<string, unknown>;
  }) {
    const { data } = await this.client.post('/admin/preset-options', payload);
    return data;
  }

  async updatePresetOption(
    presetOptionId: string,
    payload: {
      code?: string;
      enabled?: boolean;
      displayOrder?: number;
      icon?: string;
      names?: Record<string, string>;
      descriptions?: Record<string, string>;
      themeId?: string;
      themeVersion?: number;
      primaryColor?: string;
      secondaryColor?: string;
      gradientDirection?: string;
      particleType?: string;
      metadata?: Record<string, unknown>;
    },
  ) {
    const { data } = await this.client.put(`/admin/preset-options/${presetOptionId}`, payload);
    return data;
  }

  async getMoodSceneDetail(moodSceneId: string) {
    const { data } = await this.client.get(`/admin/mood-scenes/${moodSceneId}`);
    return data;
  }

  async createMoodScene(payload: {
    code: string;
    enabled?: boolean;
    displayOrder?: number;
    emoji?: string;
    names: Record<string, string>;
    descriptions?: Record<string, string>;
    defaults: Record<string, unknown>;
    musicParams?: Record<string, unknown>;
    metadata?: Record<string, unknown>;
  }) {
    const { data } = await this.client.post('/admin/mood-scenes', payload);
    return data;
  }

  async updateMoodScene(
    moodSceneId: string,
    payload: {
      code?: string;
      enabled?: boolean;
      displayOrder?: number;
      emoji?: string;
      names?: Record<string, string>;
      descriptions?: Record<string, string>;
      defaults?: Record<string, unknown>;
      musicParams?: Record<string, unknown>;
      metadata?: Record<string, unknown>;
    },
  ) {
    const { data } = await this.client.put(`/admin/mood-scenes/${moodSceneId}`, payload);
    return data;
  }

  async takedownMusic(musicId: string, reason: string) {
    const { data } = await this.client.post(`/admin/musics/${musicId}/takedown`, { reason });
    return data;
  }

  async restoreMusic(musicId: string, reason: string) {
    const { data } = await this.client.post(`/admin/musics/${musicId}/restore`, { reason });
    return data;
  }

  // 举报管理
  async getReports(params: { page?: number; pageSize?: number; status?: string; targetType?: string }) {
    const { data } = await this.client.get('/admin/reports', { params });
    return normalizePaginatedResponse(data);
  }

  async handleReport(reportId: string, action: 'dismiss' | 'takedown' | 'ban_user', note: string) {
    const { data } = await this.client.post(`/admin/reports/${reportId}/handle`, { action, note });
    return data;
  }

  // 生成任务
  async getGenerationJobs(params: { page?: number; pageSize?: number; status?: string }) {
    const { data } = await this.client.get('/admin/generation-jobs', { params });
    return normalizePaginatedResponse(data);
  }

  async retryGenerationJob(jobId: string) {
    const { data } = await this.client.post(`/admin/generation-jobs/${jobId}/retry`);
    return data;
  }

  // 版权任务
  async getCopyrightJobs(params: { page?: number; pageSize?: number; status?: string }) {
    const { data } = await this.client.get('/admin/copyright-jobs', { params });
    return normalizePaginatedResponse(data);
  }

  // 成本统计
  async getCostOverview(params?: { startDate?: string; endDate?: string }) {
    const { data } = await this.client.get('/admin/cost-stats/overview', { params });
    return normalizeCostOverview(data);
  }

  async getDailyCost(params?: { startDate?: string; endDate?: string }) {
    const { data } = await this.client.get('/admin/cost-stats/daily', { params });
    return normalizeDailyCost(data);
  }

  async getProviderCost(params?: { startDate?: string; endDate?: string }) {
    const { data } = await this.client.get('/admin/cost-stats/by-provider', { params });
    return normalizeProviderCost(data);
  }

  // 灵感值规则
  async getCreditRules() {
    const { data } = await this.client.get('/credits/rules');
    return data;
  }

  async updateCreditRule(code: string, amount: number) {
    const { data } = await this.client.put(`/admin/credit-rules/${code}`, { amount });
    return data;
  }

  async reloadCreditRules() {
    const { data } = await this.client.post('/admin/credit-rules/reload');
    return data;
  }

  // 审计日志
  async getAuditLogs(params: { page?: number; pageSize?: number; adminId?: string; action?: string }) {
    const { data } = await this.client.get('/admin/audit-logs', { params });
    return normalizePaginatedResponse(data);
  }
}

export const api = new ApiService();
export default api;
