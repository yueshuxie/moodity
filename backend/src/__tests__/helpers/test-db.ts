// Re-export entities for use in tests
export {
  User,
  UserRole,
  CreatorInfoStorageMode,
} from '../../modules/user/entities/user.entity';
export { CreatorIdentityVault } from '../../modules/user/entities/creator-identity-vault.entity';
export { RefreshToken } from '../../modules/user/entities/refresh-token.entity';
export {
  Music,
  MusicVisibility,
  ModerationStatus,
} from '../../modules/music/entities/music.entity';
export {
  MusicGenerationJob,
  GenerationJobStatus,
} from '../../modules/music/entities/music-generation-job.entity';
export { MusicVisibilityHistory } from '../../modules/music/entities/music-visibility-history.entity';
export { MusicShareLink } from '../../modules/music/entities/music-share-link.entity';
export { MusicResonance } from '../../modules/social/entities/music-resonance.entity';
export { MusicFavorite } from '../../modules/social/entities/music-favorite.entity';
export { UserFollow } from '../../modules/social/entities/user-follow.entity';

// Test helper functions that create mock data objects

import { User, UserRole, CreatorInfoStorageMode } from '../../modules/user/entities/user.entity';
import { Music, MusicVisibility, ModerationStatus } from '../../modules/music/entities/music.entity';
import { MusicGenerationJob, GenerationJobStatus } from '../../modules/music/entities/music-generation-job.entity';

let idCounter = 1;

function generateId(): string {
  return `test-${Date.now()}-${idCounter++}`;
}

// Creates a plain object matching User entity shape
export function createTestUser(overrides: Partial<User> = {}): User {
  const id = (overrides as any)?.id || generateId();
  return {
    id,
    email: overrides.email || `test-${Date.now()}@example.com`,
    passwordHash: overrides.passwordHash || '$2b$12$test',
    name: overrides.name || 'Test User',
    avatar: overrides.avatar ?? null,
    bio: overrides.bio ?? null,
    role: overrides.role || UserRole.USER,
    musicCount: overrides.musicCount ?? 0,
    certifiedCount: overrides.certifiedCount ?? 0,
    favoriteCount: overrides.favoriteCount ?? 0,
    followersCount: overrides.followersCount ?? 0,
    followingCount: overrides.followingCount ?? 0,
    creatorInfoStorageMode:
      overrides.creatorInfoStorageMode || CreatorInfoStorageMode.LOCAL_ONLY,
    creatorInfoBackupUpdatedAt: overrides.creatorInfoBackupUpdatedAt ?? null,
    hasSetupCreatorInfo: overrides.hasSetupCreatorInfo ?? false,
    isActive: overrides.isActive ?? true,
    walletAddress: overrides.walletAddress ?? null,
    lastSigningWalletAddress: overrides.lastSigningWalletAddress ?? null,
    lastSigningMethod: overrides.lastSigningMethod ?? null,
    lastSigningProviderName: overrides.lastSigningProviderName ?? null,
    lastSignedAt: overrides.lastSignedAt ?? null,
    creatorIdentityVault: null as any,
    walletBinding: null as any,
    musics: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    lastLoginAt: null,
  } as unknown as User;
}

// Creates a plain object matching Music entity shape
export function createTestMusic(author: User, overrides: Partial<Music> = {}): Music {
  const id = (overrides as any)?.id || generateId();
  return {
    id,
    authorId: author.id,
    author: author as any,
    title: overrides.title || 'Test Music',
    description: overrides.description || 'Test Description',
    lyrics: overrides.lyrics ?? null,
    tags: overrides.tags || ['test'],
    duration: overrides.duration ?? 30,
    audioUrl: overrides.audioUrl ?? null,
    cdnUrl: overrides.cdnUrl ?? null,
    storageKey: overrides.storageKey ?? null,
    visibility: overrides.visibility || MusicVisibility.PRIVATE,
    moderationStatus: overrides.moderationStatus || ModerationStatus.NORMAL,
    resonanceCount: overrides.resonanceCount ?? 0,
    favoriteCount: overrides.favoriteCount ?? 0,
    playCount: overrides.playCount ?? 0,
    emotionType: overrides.emotionType ?? null,
    scenePreset: overrides.scenePreset ?? null,
    moodSceneId: overrides.moodSceneId ?? null,
    style: overrides.style ?? null,
    resolvedConfig: overrides.resolvedConfig ?? null,
    themeId: overrides.themeId ?? null,
    themeVersion: overrides.themeVersion ?? null,
    visualSeed: overrides.visualSeed ?? null,
    particleType: overrides.particleType ?? null,
    emotionTag: overrides.emotionTag ?? null,
    isCertified: overrides.isCertified ?? false,
    claimantAddress: overrides.claimantAddress ?? null,
    publishAddress: overrides.publishAddress ?? null,
    certificateId: overrides.certificateId ?? null,
    publishedAt: overrides.publishedAt ?? null,
    generationJobId: overrides.generationJobId ?? null,
    provider: overrides.provider ?? null,
    generationCost: overrides.generationCost ?? null,
    generationPrompt: overrides.generationPrompt ?? null,
    visibilityHistory: [],
    shareLinks: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Music;
}

// Creates a plain object matching MusicGenerationJob entity shape
export function createTestJob(user: User, overrides: Partial<MusicGenerationJob> = {}): MusicGenerationJob {
  const id = (overrides as any)?.id || generateId();
  return {
    id,
    userId: user.id,
    user: user as any,
    prompt: overrides.prompt || 'Test prompt',
    emotionTag: overrides.emotionTag ?? null,
    status: overrides.status || GenerationJobStatus.QUEUED,
    provider: overrides.provider ?? null,
    generationPrompt: overrides.generationPrompt ?? null,
    externalJobId: null,
    musicId: null,
    music: null,
    scenePreset: null,
    moodSceneId: overrides.moodSceneId ?? null,
    advancedConfig: null,
    resolvedConfig: overrides.resolvedConfig ?? null,
    providerResponse: null,
    errorMessage: overrides.errorMessage ?? null,
    cost: overrides.cost ?? null,
    durationMs: overrides.durationMs ?? null,
    retryCount: overrides.retryCount ?? 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    startedAt: null,
    completedAt: null,
  } as unknown as MusicGenerationJob;
}

// Mock repository factory - creates a mock TypeORM repository
export function createMockRepository<T>(store: Map<string, T>): any {
  return {
    create: jest.fn((dto: Partial<T>) => ({ ...dto })),
    save: jest.fn(async (entity: any) => {
      const id = entity.id || generateId();
      const saved = { ...entity, id };
      entity.id = id;
      store.set(id, saved);
      return saved;
    }),
    findOne: jest.fn(async (options: any) => {
      const where = options?.where || {};
      for (const [, entity] of store) {
        let matches = true;
        for (const key in where) {
          if ((entity as any)[key] !== where[key]) {
            matches = false;
            break;
          }
        }
        if (matches) return entity;
      }
      return null;
    }),
    findBy: jest.fn(async (where: any) => {
      const results: T[] = [];
      for (const [, entity] of store) {
        let matches = true;
        for (const key in where) {
          if ((entity as any)[key] !== where[key]) {
            matches = false;
            break;
          }
        }
        if (matches) results.push(entity);
      }
      return results;
    }),
    find: jest.fn(async (options?: any) => {
      const results: T[] = [];
      const where = options?.where || {};
      for (const [, entity] of store) {
        let matches = true;
        for (const key in where) {
          if ((entity as any)[key] !== where[key]) {
            matches = false;
            break;
          }
        }
        if (matches) results.push(entity);
      }
      return results;
    }),
    delete: jest.fn(async (criteria: any) => {
      if (typeof criteria === 'string') {
        store.delete(criteria);
        return { affected: 1 };
      }
      let deleted = 0;
      for (const [key, entity] of store) {
        let matches = true;
        for (const k in criteria) {
          if ((entity as any)[k] !== criteria[k]) {
            matches = false;
            break;
          }
        }
        if (matches) {
          store.delete(key);
          deleted++;
        }
      }
      return { affected: deleted };
    }),
    remove: jest.fn(async (entity: any) => {
      store.delete(entity.id);
      return entity;
    }),
    update: jest.fn(async (criteria: any, partial: any) => {
      if (typeof criteria === 'string') {
        const existing = store.get(criteria);
        if (existing) {
          store.set(criteria, { ...existing, ...partial });
          return { affected: 1 };
        }
        return { affected: 0 };
      }

      let affected = 0;
      for (const [key, entity] of store) {
        let matches = true;
        for (const critKey in criteria) {
          if ((entity as any)[critKey] !== criteria[critKey]) {
            matches = false;
            break;
          }
        }
        if (matches) {
          store.set(key, { ...entity, ...partial });
          affected++;
        }
      }

      return { affected };
    }),
    count: jest.fn(async (options?: any) => {
      if (!options?.where) return store.size;
      let cnt = 0;
      for (const [, entity] of store) {
        let matches = true;
        for (const key in options.where) {
          if ((entity as any)[key] !== options.where[key]) {
            matches = false;
            break;
          }
        }
        if (matches) cnt++;
      }
      return cnt;
    }),
    findAndCount: jest.fn(async (options?: any) => {
      const results: T[] = [];
      const where = options?.where || {};
      for (const [, entity] of store) {
        let matches = true;
        for (const key in where) {
          if ((entity as any)[key] !== where[key]) {
            matches = false;
            break;
          }
        }
        if (matches) {
          results.push(entity);
        }
      }
      // Apply skip and take
      const skip = options?.skip || 0;
      const take = options?.take || results.length;
      const paginatedResults = results.slice(skip, skip + take);
      return [paginatedResults, results.length];
    }),
    clear: jest.fn(async () => {
      store.clear();
    }),
    increment: jest.fn(async (criteria: any, property: string, value: number) => {
      for (const [key, entity] of store) {
        let matches = true;
        for (const critKey in criteria) {
          if ((entity as any)[critKey] !== criteria[critKey]) {
            matches = false;
            break;
          }
        }
        if (matches) {
          (entity as any)[property] = ((entity as any)[property] || 0) + value;
          store.set(key, entity);
        }
      }
      return { affected: 1 };
    }),
    decrement: jest.fn(async (criteria: any, property: string, value: number) => {
      return createMockRepository(store).increment(criteria, property, -value);
    }),
    createQueryBuilder: jest.fn(() => ({
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      leftJoin: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      having: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getOne: jest.fn().mockResolvedValue(null),
      getCount: jest.fn().mockResolvedValue(0),
      getRawMany: jest.fn().mockResolvedValue([]),
      getRawOne: jest.fn().mockResolvedValue(null),
    })),
  };
}

// Mock DataSource factory
export function createMockDataSource(repositories: Record<string, any>): any {
  return {
    isInitialized: true,
    getRepository: (entity: any) => {
      const name = typeof entity === 'string' ? entity : (entity as any).name;
      return repositories[name] || createMockRepository(new Map());
    },
    transaction: jest.fn(async (fn: any) => fn()),
    synchronize: jest.fn().mockResolvedValue(undefined),
    destroy: jest.fn().mockResolvedValue(undefined),
  };
}

// Setup and cleanup helpers for tests
export function setupTestStores() {
  return {
    users: new Map<string, User>(),
    musics: new Map<string, Music>(),
    jobs: new Map<string, MusicGenerationJob>(),
  };
}

export async function setupTestDatabase(): Promise<any> {
  // Legacy function - now returns empty mock DataSource
  return createMockDataSource({});
}

export async function cleanupTestDatabase(): Promise<void> {
  // Legacy function - no-op now
}
