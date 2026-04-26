import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { MusicService } from '../modules/music/music.service';
import { CreditsService } from '../modules/credits/credits.service';
import { StorageService } from '../modules/storage/storage.service';
import { PresetResolverService } from '../modules/music/services/preset-resolver.service';
import { MoodSceneCatalogService } from '../modules/music/services/mood-scene-catalog.service';
import {
  User,
  Music,
  MusicVisibility,
  ModerationStatus,
  MusicGenerationJob,
  GenerationJobStatus,
  MusicVisibilityHistory,
  MusicShareLink,
  MusicFavorite,
  MusicResonance,
  createTestUser,
  createTestMusic,
  createTestJob,
  createMockRepository,
} from './helpers/test-db';

// Mock Queue
const mockQueue = {
  add: jest.fn().mockResolvedValue({ id: 'mock-job-id' }),
};

describe('MusicService', () => {
  let musicService: MusicService;
  let musicRepository: any;
  let jobRepository: any;
  let userRepository: any;
  let visibilityHistoryRepository: any;
  let shareLinkRepository: any;
  let favoriteRepository: any;
  let resonanceRepository: any;
  let musicStore: Map<string, Music>;
  let jobStore: Map<string, MusicGenerationJob>;
  let userStore: Map<string, User>;
  let favoriteStore: Map<string, MusicFavorite>;
  let resonanceStore: Map<string, MusicResonance>;
  let mockConfigService: {
    get: jest.Mock;
  };

  beforeEach(async () => {
    // Reset stores and mocks
    musicStore = new Map();
    jobStore = new Map();
    userStore = new Map();
    favoriteStore = new Map();
    resonanceStore = new Map();

    musicRepository = createMockRepository<Music>(musicStore);
    jobRepository = createMockRepository<MusicGenerationJob>(jobStore);
    userRepository = createMockRepository<User>(userStore);
    visibilityHistoryRepository = createMockRepository(new Map());
    shareLinkRepository = createMockRepository(new Map());
    favoriteRepository = createMockRepository<MusicFavorite>(favoriteStore);
    resonanceRepository = createMockRepository<MusicResonance>(resonanceStore);

    // Override findOne for music repository to handle visibility checks
    musicRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      if (where.id) {
        return musicStore.get(where.id) || null;
      }
      return null;
    });

    // Override findOne for job repository
    jobRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      if (where.id) {
        return jobStore.get(where.id) || null;
      }
      return null;
    });

    // Override findOne for user repository
    userRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      if (where.id) {
        return userStore.get(where.id) || null;
      }
      return null;
    });

    favoriteRepository.find.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      const userId = where.userId;
      const musicIds = where.musicId?._value ?? where.musicId?._values ?? [];
      return Array.from(favoriteStore.values()).filter((favorite) => {
        if (favorite.userId !== userId) {
          return false;
        }
        return musicIds.length === 0 || musicIds.includes(favorite.musicId);
      });
    });

    resonanceRepository.find.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      const userId = where.userId;
      const musicIds = where.musicId?._value ?? where.musicId?._values ?? [];
      return Array.from(resonanceStore.values()).filter((resonance) => {
        if (resonance.userId !== userId) {
          return false;
        }
        return musicIds.length === 0 || musicIds.includes(resonance.musicId);
      });
    });

    const mockDataSource = {
      transaction: jest.fn((fn: any) =>
        fn({
          createQueryBuilder: jest.fn().mockReturnValue({
            setLock: jest.fn().mockReturnThis(),
            where: jest.fn().mockReturnThis(),
            getOne: jest.fn().mockResolvedValue(null),
          }),
          save: jest.fn().mockResolvedValue(undefined),
        }),
      ),
    };
    mockConfigService = {
      get: jest.fn().mockImplementation((key: string, defaultValue?: any) => {
        if (key === 'MUSIC_PROVIDER') {
          return 'mock';
        }
        return defaultValue;
      }),
    };
    const mockCreditsService = {
      assertCanSpendForMusic: jest.fn().mockResolvedValue(undefined),
      rewardFirstShare: jest.fn().mockResolvedValue({
        credits: 0,
        message: 'ok',
      }),
    };
    const mockStorageService = {
      generateSignedUrl: jest.fn().mockImplementation(async (key: string) => `signed://${key}`),
    };
    const mockPresetResolverService = {
      resolveGenerationInput: jest.fn().mockImplementation(async (dto: any) => ({
        prompt: dto.prompt,
        moodSceneId: dto.moodSceneId,
        emotionTag: dto.emotionTag,
        scenePreset: dto.scenePreset,
        advancedConfig: dto.advancedConfig,
        resolvedConfig: dto.advancedConfig ?? {},
      })),
    };
    const mockMoodSceneCatalogService = {
      resolveMoodScene: jest.fn().mockResolvedValue(null),
    };

    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MusicService,
        {
          provide: getRepositoryToken(Music),
          useValue: musicRepository,
        },
        {
          provide: getRepositoryToken(MusicGenerationJob),
          useValue: jobRepository,
        },
        {
          provide: getRepositoryToken(MusicVisibilityHistory),
          useValue: visibilityHistoryRepository,
        },
        {
          provide: getRepositoryToken(MusicShareLink),
          useValue: shareLinkRepository,
        },
        {
          provide: getRepositoryToken(MusicFavorite),
          useValue: favoriteRepository,
        },
        {
          provide: getRepositoryToken(MusicResonance),
          useValue: resonanceRepository,
        },
        {
          provide: getRepositoryToken(User),
          useValue: userRepository,
        },
        {
          provide: 'BullQueue_music-generation',
          useValue: mockQueue,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: CreditsService,
          useValue: mockCreditsService,
        },
        {
          provide: StorageService,
          useValue: mockStorageService,
        },
        {
          provide: PresetResolverService,
          useValue: mockPresetResolverService,
        },
        {
          provide: MoodSceneCatalogService,
          useValue: mockMoodSceneCatalogService,
        },
      ],
    }).compile();

    musicService = module.get<MusicService>(MusicService);
  });

  describe('createGenerationJob', () => {
    it('should create a generation job and add to queue', async () => {
      const user = createTestUser();
      userStore.set(user.id, user);

      const result = await musicService.createGenerationJob(user.id, {
        prompt: 'Test prompt',
        emotionTag: '快乐',
      });

      expect(result).toHaveProperty('jobId');
      expect(mockQueue.add).toHaveBeenCalled();
    });
  });

  describe('getGenerationJob', () => {
    it('should return job details for owner', async () => {
      const user = createTestUser();
      const job = createTestJob(user);
      jobStore.set(job.id, job);

      const result = await musicService.getGenerationJob(job.id, user.id);

      expect(result.id).toBe(job.id);
      expect(result.status).toBe(GenerationJobStatus.QUEUED);
    });

    it('should include personalized interaction flags in music detail responses', async () => {
      const user = createTestUser();
      const music = createTestMusic(user, {
        visibility: MusicVisibility.PRIVATE,
      });

      musicStore.set(music.id, music);
      favoriteStore.set('favorite-1', {
        id: 'favorite-1',
        userId: user.id,
        musicId: music.id,
        createdAt: new Date(),
      } as MusicFavorite);
      resonanceStore.set('resonance-1', {
        id: 'resonance-1',
        userId: user.id,
        musicId: music.id,
        createdAt: new Date(),
      } as MusicResonance);

      const result = await musicService.getMusicById(music.id, user.id);

      expect(result.isFavorited).toBe(true);
      expect(result.isResonated).toBe(true);
    });

    it('should throw NotFoundException for non-existent job', async () => {
      await expect(
        musicService.getGenerationJob('non-existent-id', 'user-id')
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for non-owner', async () => {
      const user1 = createTestUser({ email: 'user1@test.com' });
      const user2 = createTestUser({ email: 'user2@test.com' });
      const job = createTestJob(user1);
      jobStore.set(job.id, job);

      await expect(
        musicService.getGenerationJob(job.id, user2.id)
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('deleteMusic', () => {
    it('should soft delete music for owner', async () => {
      const user = createTestUser();
      const music = createTestMusic(user);
      musicStore.set(music.id, music);

      await musicService.deleteMusic(music.id, user.id);

      const deletedMusic = musicStore.get(music.id);
      expect(deletedMusic?.moderationStatus).toBe(ModerationStatus.REMOVED);
    });

    it('should throw NotFoundException for non-existent music', async () => {
      const user = createTestUser();

      await expect(
        musicService.deleteMusic('non-existent-id', user.id)
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for non-owner', async () => {
      const user1 = createTestUser({ email: 'owner@test.com' });
      const user2 = createTestUser({ email: 'other@test.com' });
      const music = createTestMusic(user1);
      musicStore.set(music.id, music);

      await expect(
        musicService.deleteMusic(music.id, user2.id)
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('visibility management', () => {
    describe('createShareLink', () => {
      it('should create share link and update visibility to Shared', async () => {
        const user = createTestUser();
        const music = createTestMusic(user, {
          visibility: MusicVisibility.PRIVATE,
        });
        musicStore.set(music.id, music);

        const result = await musicService.createShareLink(music.id, user.id);

        expect(result).toHaveProperty('shareToken');
        expect(result).toHaveProperty('shareUrl');

        const updatedMusic = musicStore.get(music.id);
        expect(updatedMusic?.visibility).toBe(MusicVisibility.SHARED);
      });

      it('should use preview share url when SHARE_BASE_URL is configured', async () => {
        mockConfigService.get.mockImplementation((key: string, defaultValue?: any) => {
          if (key === 'MUSIC_PROVIDER') {
            return 'mock';
          }
          if (key === 'SHARE_BASE_URL') {
            return 'https://share.example.com';
          }
          return defaultValue;
        });

        const user = createTestUser();
        const music = createTestMusic(user, {
          visibility: MusicVisibility.PRIVATE,
        });
        musicStore.set(music.id, music);

        const result = await musicService.createShareLink(music.id, user.id);

        expect(result.shareUrl).toMatch(/^https:\/\/share\.example\.com\/s\/.+/);
      });
    });

    describe('publishToDiscover', () => {
      it('should publish private music to discover', async () => {
        const user = createTestUser();
        const music = createTestMusic(user, {
          visibility: MusicVisibility.PRIVATE,
        });
        musicStore.set(music.id, music);

        await musicService.publishToDiscover(music.id, user.id);

        const updatedMusic = musicStore.get(music.id);
        expect(updatedMusic?.visibility).toBe(MusicVisibility.PUBLIC);
        expect(updatedMusic?.publishedAt).toBeDefined();
      });

      it('should throw BadRequestException for already published music', async () => {
        const user = createTestUser();
        const music = createTestMusic(user, {
          visibility: MusicVisibility.PUBLIC,
        });
        musicStore.set(music.id, music);

        await expect(
          musicService.publishToDiscover(music.id, user.id)
        ).rejects.toThrow(BadRequestException);
      });
    });

    describe('unpublish', () => {
      it('should unpublish music and change to Shared', async () => {
        const user = createTestUser();
        const music = createTestMusic(user, {
          visibility: MusicVisibility.PUBLIC,
        });
        musicStore.set(music.id, music);

        await musicService.unpublish(music.id, user.id);

        const updatedMusic = musicStore.get(music.id);
        expect(updatedMusic?.visibility).toBe(MusicVisibility.SHARED);
      });

      it('should throw BadRequestException for non-public music', async () => {
        const user = createTestUser();
        const music = createTestMusic(user, {
          visibility: MusicVisibility.PRIVATE,
        });
        musicStore.set(music.id, music);

        await expect(
          musicService.unpublish(music.id, user.id)
        ).rejects.toThrow(BadRequestException);
      });
    });

    describe('unshare', () => {
      it('should unshare music and change to Private', async () => {
        const user = createTestUser();
        const music = createTestMusic(user, {
          visibility: MusicVisibility.SHARED,
        });
        musicStore.set(music.id, music);

        await musicService.unshare(music.id, user.id);

        const updatedMusic = musicStore.get(music.id);
        expect(updatedMusic?.visibility).toBe(MusicVisibility.PRIVATE);
      });
    });
  });

  describe('getMusicById', () => {
    it('should return music for public visibility', async () => {
      const user = createTestUser();
      const music = createTestMusic(user, {
        visibility: MusicVisibility.PUBLIC,
      });
      musicStore.set(music.id, music);

      const result = await musicService.getMusicById(music.id, undefined);

      expect(result.id).toBe(music.id);
      expect(result.title).toBe(music.title);
    });

    it('should return music for owner', async () => {
      const user = createTestUser();
      const music = createTestMusic(user, {
        visibility: MusicVisibility.PRIVATE,
      });
      musicStore.set(music.id, music);

      const result = await musicService.getMusicById(music.id, user.id);

      expect(result.id).toBe(music.id);
    });

    it('should throw ForbiddenException for private music without access', async () => {
      const user1 = createTestUser({ email: 'owner@test.com' });
      const user2 = createTestUser({ email: 'other@test.com' });
      const music = createTestMusic(user1, {
        visibility: MusicVisibility.PRIVATE,
      });
      musicStore.set(music.id, music);

      await expect(
        musicService.getMusicById(music.id, user2.id)
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
