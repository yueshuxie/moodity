import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { SocialService } from '../modules/social/social.service';
import {
  User,
  Music,
  MusicResonance,
  MusicFavorite,
  UserFollow,
  createTestUser,
  createTestMusic,
  createMockRepository,
} from './helpers/test-db';

describe('SocialService', () => {
  let socialService: SocialService;
  let resonanceRepository: any;
  let favoriteRepository: any;
  let followRepository: any;
  let musicRepository: any;
  let userRepository: any;
  let resonanceStore: Map<string, MusicResonance>;
  let favoriteStore: Map<string, MusicFavorite>;
  let followStore: Map<string, UserFollow>;
  let musicStore: Map<string, Music>;
  let userStore: Map<string, User>;

  beforeEach(async () => {
    // Reset stores
    resonanceStore = new Map();
    favoriteStore = new Map();
    followStore = new Map();
    musicStore = new Map();
    userStore = new Map();

    resonanceRepository = createMockRepository<MusicResonance>(resonanceStore);
    favoriteRepository = createMockRepository<MusicFavorite>(favoriteStore);
    followRepository = createMockRepository<UserFollow>(followStore);
    musicRepository = createMockRepository<Music>(musicStore);
    userRepository = createMockRepository<User>(userStore);

    // Override findOne for composite key lookups
    resonanceRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      for (const [, entity] of resonanceStore) {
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
    });

    favoriteRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      for (const [, entity] of favoriteStore) {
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
    });

    followRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      for (const [, entity] of followStore) {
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
    });

    musicRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      if (where.id) {
        return musicStore.get(where.id) || null;
      }
      return null;
    });

    userRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      if (where.id) {
        return userStore.get(where.id) || null;
      }
      return null;
    });

    const mockDataSource = {
      transaction: jest.fn((fn: any) => fn({
        createQueryBuilder: jest.fn().mockReturnValue({
          setLock: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          getOne: jest.fn().mockResolvedValue(null),
        }),
        save: jest.fn().mockResolvedValue(undefined),
      })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SocialService,
        {
          provide: getRepositoryToken(MusicResonance),
          useValue: resonanceRepository,
        },
        {
          provide: getRepositoryToken(MusicFavorite),
          useValue: favoriteRepository,
        },
        {
          provide: getRepositoryToken(UserFollow),
          useValue: followRepository,
        },
        {
          provide: getRepositoryToken(Music),
          useValue: musicRepository,
        },
        {
          provide: getRepositoryToken(User),
          useValue: userRepository,
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
      ],
    }).compile();

    socialService = module.get<SocialService>(SocialService);
  });

  // ==================== Resonance Tests ====================

  describe('createResonance', () => {
    it('should create resonance successfully', async () => {
      const user = createTestUser();
      const music = createTestMusic(user);
      userStore.set(user.id, user);
      musicStore.set(music.id, music);

      await socialService.createResonance(user.id, music.id);

      let created = false;
      for (const [, entity] of resonanceStore) {
        if ((entity as any).userId === user.id && (entity as any).musicId === music.id) {
          created = true;
          break;
        }
      }
      expect(created).toBe(true);

      const updatedMusic = musicStore.get(music.id);
      expect(updatedMusic?.resonanceCount).toBe(1);
    });

    it('should throw NotFoundException for non-existent music', async () => {
      const user = createTestUser();
      userStore.set(user.id, user);

      await expect(
        socialService.createResonance(user.id, 'non-existent-id')
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for duplicate resonance', async () => {
      const user = createTestUser();
      const music = createTestMusic(user);
      userStore.set(user.id, user);
      musicStore.set(music.id, music);

      await socialService.createResonance(user.id, music.id);

      await expect(
        socialService.createResonance(user.id, music.id)
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('removeResonance', () => {
    it('should remove resonance successfully', async () => {
      const user = createTestUser();
      const music = createTestMusic(user, { resonanceCount: 1 });
      userStore.set(user.id, user);
      musicStore.set(music.id, music);

      // Add resonance to store
      const resonance = { userId: user.id, musicId: music.id, id: 'res-1' };
      resonanceStore.set('res-1', resonance as any);

      await socialService.removeResonance(user.id, music.id);

      expect(resonanceStore.has('res-1')).toBe(false);

      const updatedMusic = musicStore.get(music.id);
      expect(updatedMusic?.resonanceCount).toBe(0);
    });

    it('should throw NotFoundException for non-existent resonance', async () => {
      const user = createTestUser();
      const music = createTestMusic(user);
      userStore.set(user.id, user);
      musicStore.set(music.id, music);

      await expect(
        socialService.removeResonance(user.id, music.id)
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== Favorite Tests ====================

  describe('createFavorite', () => {
    it('should create favorite successfully', async () => {
      const user = createTestUser();
      const music = createTestMusic(user);
      userStore.set(user.id, user);
      musicStore.set(music.id, music);

      await socialService.createFavorite(user.id, music.id);

      let created = false;
      for (const [, entity] of favoriteStore) {
        if ((entity as any).userId === user.id && (entity as any).musicId === music.id) {
          created = true;
          break;
        }
      }
      expect(created).toBe(true);

      const updatedMusic = musicStore.get(music.id);
      expect(updatedMusic?.favoriteCount).toBe(1);
    });

    it('should throw BadRequestException for duplicate favorite', async () => {
      const user = createTestUser();
      const music = createTestMusic(user);
      userStore.set(user.id, user);
      musicStore.set(music.id, music);

      await socialService.createFavorite(user.id, music.id);

      await expect(
        socialService.createFavorite(user.id, music.id)
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('removeFavorite', () => {
    it('should remove favorite successfully', async () => {
      const user = createTestUser();
      const music = createTestMusic(user, { favoriteCount: 1 });
      userStore.set(user.id, user);
      musicStore.set(music.id, music);

      // Add favorite to store
      const favorite = { userId: user.id, musicId: music.id, id: 'fav-1' };
      favoriteStore.set('fav-1', favorite as any);

      await socialService.removeFavorite(user.id, music.id);

      expect(favoriteStore.has('fav-1')).toBe(false);

      const updatedMusic = musicStore.get(music.id);
      expect(updatedMusic?.favoriteCount).toBe(0);
    });
  });

  // ==================== Follow Tests ====================

  describe('createFollow', () => {
    it('should create follow successfully', async () => {
      const follower = createTestUser({ email: 'follower@test.com' });
      const following = createTestUser({ email: 'following@test.com' });
      userStore.set(follower.id, follower);
      userStore.set(following.id, following);

      await socialService.createFollow(follower.id, following.id);

      let created = false;
      for (const [, entity] of followStore) {
        if ((entity as any).followerId === follower.id && (entity as any).followingId === following.id) {
          created = true;
          break;
        }
      }
      expect(created).toBe(true);
    });

    it('should throw BadRequestException for self-follow', async () => {
      const user = createTestUser();
      userStore.set(user.id, user);

      await expect(
        socialService.createFollow(user.id, user.id)
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException for non-existent user', async () => {
      const user = createTestUser();
      userStore.set(user.id, user);

      await expect(
        socialService.createFollow(user.id, 'non-existent-id')
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for duplicate follow', async () => {
      const follower = createTestUser({ email: 'dup-follower@test.com' });
      const following = createTestUser({ email: 'dup-following@test.com' });
      userStore.set(follower.id, follower);
      userStore.set(following.id, following);

      await socialService.createFollow(follower.id, following.id);

      await expect(
        socialService.createFollow(follower.id, following.id)
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('removeFollow', () => {
    it('should remove follow successfully', async () => {
      const follower = createTestUser({ email: 'rem-follower@test.com' });
      const following = createTestUser({ email: 'rem-following@test.com' });
      userStore.set(follower.id, follower);
      userStore.set(following.id, following);

      // Add follow to store
      const follow = { followerId: follower.id, followingId: following.id, id: 'follow-1' };
      followStore.set('follow-1', follow as any);

      await socialService.removeFollow(follower.id, following.id);

      expect(followStore.has('follow-1')).toBe(false);
    });

    it('should throw NotFoundException for non-existent follow', async () => {
      const follower = createTestUser();
      const following = createTestUser({ email: 'not-following@test.com' });
      userStore.set(follower.id, follower);
      userStore.set(following.id, following);

      await expect(
        socialService.removeFollow(follower.id, following.id)
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ==================== List Tests ====================

  describe('getFollowers', () => {
    it('should return paginated followers list', async () => {
      const user = createTestUser();
      const followers = [
        createTestUser({ email: 'follower1@test.com', name: 'Follower 1' }),
        createTestUser({ email: 'follower2@test.com', name: 'Follower 2' }),
      ];
      userStore.set(user.id, user);

      for (const f of followers) {
        userStore.set(f.id, f);
        const follow = {
          followerId: f.id,
          followingId: user.id,
          id: `follow-${f.id}`,
          follower: f, // Add the relation
          createdAt: new Date(),
        };
        followStore.set(`follow-${f.id}`, follow as any);
      }

      const result = await socialService.getFollowers(user.id, 1, 10);

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(10);
    });

    it('should return empty list for user with no followers', async () => {
      const user = createTestUser();
      userStore.set(user.id, user);

      const result = await socialService.getFollowers(user.id, 1, 10);

      expect(result.items).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  describe('getFollowing', () => {
    it('should return paginated following list', async () => {
      const user = createTestUser();
      const following = [
        createTestUser({ email: 'following1@test.com', name: 'Following 1' }),
        createTestUser({ email: 'following2@test.com', name: 'Following 2' }),
      ];
      userStore.set(user.id, user);

      for (const f of following) {
        userStore.set(f.id, f);
        const follow = {
          followerId: user.id,
          followingId: f.id,
          id: `following-${f.id}`,
          following: f, // Add the relation
          createdAt: new Date(),
        };
        followStore.set(`following-${f.id}`, follow as any);
      }

      const result = await socialService.getFollowing(user.id, 1, 10);

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });
});
