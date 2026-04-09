import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

// Mock JWT Service
export const mockJwtService = {
  sign: jest.fn().mockReturnValue('mock-access-token'),
  verify: jest.fn().mockReturnValue({ sub: 'user-id', email: 'test@example.com' }),
};

// Mock ConfigService
export const mockConfigService = {
  get: jest.fn().mockImplementation((key: string, defaultValue?: any) => {
    const config: Record<string, any> = {
      'JWT_SECRET': 'test-jwt-secret-key-at-least-32-chars',
      'JWT_EXPIRES_IN': '7d',
      'JWT_REFRESH_EXPIRES_IN': '30d',
      'NODE_ENV': 'test',
      'REDIS_HOST': 'localhost',
      'REDIS_PORT': 6379,
    };
    return config[key] ?? defaultValue;
  }),
};

// Mock BullMQ Queue
export const createMockQueue = () => ({
  add: jest.fn().mockResolvedValue({ id: 'mock-job-id' }),
  getJob: jest.fn(),
  getJobs: jest.fn().mockResolvedValue([]),
  removeJobs: jest.fn(),
  clean: jest.fn(),
  pause: jest.fn(),
  resume: jest.fn(),
  close: jest.fn(),
});

// Mock Redis Service
export const mockRedisService = {
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(undefined),
  exists: jest.fn().mockResolvedValue(false),
  addToBlacklist: jest.fn().mockResolvedValue(undefined),
  isBlacklisted: jest.fn().mockResolvedValue(false),
  checkRateLimit: jest.fn().mockResolvedValue({ allowed: true, remaining: 100, resetAt: Date.now() }),
  acquireLock: jest.fn().mockResolvedValue(true),
  releaseLock: jest.fn().mockResolvedValue(undefined),
  cacheSet: jest.fn().mockResolvedValue(undefined),
  cacheGet: jest.fn().mockResolvedValue(null),
  cacheDel: jest.fn().mockResolvedValue(undefined),
};

// Mock Storage Service
export const mockStorageService = {
  uploadAudio: jest.fn().mockResolvedValue({
    url: 'https://cdn.example.com/audio.mp3',
    cdnUrl: 'https://cdn.example.com/audio.mp3',
    key: 'audio/test.mp3',
  }),
  deleteFile: jest.fn().mockResolvedValue(undefined),
  generateSignedUrl: jest.fn().mockResolvedValue('https://signed-url.example.com'),
  generatePresignedUploadUrl: jest.fn().mockResolvedValue({
    uploadUrl: 'https://signed-upload.example.com',
    url: 'https://cdn.example.com/audio.mp3',
    cdnUrl: 'https://cdn.example.com/audio.mp3',
    key: 'audio/test.mp3',
    expiresAt: '2026-03-26T00:00:00.000Z',
  }),
};

// Helper to create module overrides for testing
export const createTestingModuleOptions = (overrides: Record<string, any> = {}) => ({
  providers: [],
  imports: [],
  controllers: [],
  ...overrides,
});
