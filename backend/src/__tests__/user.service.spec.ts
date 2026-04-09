import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { UserService } from '../modules/user/user.service';
import {
  User,
  CreatorIdentityVault,
  CreatorInfoStorageMode,
  createTestUser,
  createMockRepository,
} from './helpers/test-db';

describe('UserService', () => {
  let userService: UserService;
  let userRepository: any;
  let vaultRepository: any;
  let userStore: Map<string, User>;
  let vaultStore: Map<string, CreatorIdentityVault>;

  beforeEach(async () => {
    userStore = new Map();
    vaultStore = new Map();
    userRepository = createMockRepository<User>(userStore);
    vaultRepository = createMockRepository<CreatorIdentityVault>(vaultStore);

    // Override findOne to handle id lookup
    userRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      if (where.id) {
        const user = userStore.get(where.id);
        if (user && options.select) {
          // Apply select - return only selected fields
          const selected: any = {};
          for (const field of options.select) {
            if (field in user) {
              selected[field] = user[field as keyof User];
            }
          }
          return selected;
        }
        return user || null;
      }
      return null;
    });

    vaultRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      if (where.userId) {
        for (const vault of vaultStore.values()) {
          if (vault.userId === where.userId) {
            return vault;
          }
        }
      }
      return null;
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: getRepositoryToken(User),
          useValue: userRepository,
        },
        {
          provide: getRepositoryToken(CreatorIdentityVault),
          useValue: vaultRepository,
        },
      ],
    }).compile();

    userService = module.get<UserService>(UserService);
  });

  describe('getUserById', () => {
    it('should return user by id', async () => {
      const user = createTestUser();
      userStore.set(user.id, user);

      const result = await userService.getUserById(user.id);

      expect(result).not.toBeNull();
      expect(result?.email).toBe(user.email);
      expect(result?.name).toBe(user.name);
    });

    it('should return null for non-existent user', async () => {
      const result = await userService.getUserById('non-existent-id');

      expect(result).toBeNull();
    });
  });

  describe('getUserProfile', () => {
    it('should return user profile', async () => {
      const user = createTestUser({
        bio: 'Test bio',
        musicCount: 5,
        certifiedCount: 2,
        followersCount: 100,
        followingCount: 50,
      });
      userStore.set(user.id, user);

      const result = await userService.getUserProfile(user.id);

      expect(result.id).toBe(user.id);
      expect(result.name).toBe(user.name);
      expect(result.bio).toBe('Test bio');
      expect(result.musicCount).toBe(5);
      expect(result.certifiedCount).toBe(2);
      expect(result.followersCount).toBe(100);
      expect(result.followingCount).toBe(50);
    });

    it('should throw NotFoundException for non-existent user', async () => {
      await expect(
        userService.getUserProfile('non-existent-id')
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateCreatorInfoStorageMode', () => {
    it('should update storage mode to server_encrypted', async () => {
      const user = createTestUser();
      userStore.set(user.id, user);
      vaultStore.set('vault-1', {
        id: 'vault-1',
        userId: user.id,
        storageMode: CreatorInfoStorageMode.LOCAL_ONLY,
        schemaVersion: null,
        identityHash: null,
        payloadChecksum: null,
        encryptedPayload: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as CreatorIdentityVault);

      await userService.updateCreatorInfoStorageMode(
        user.id,
        CreatorInfoStorageMode.SERVER_ENCRYPTED
      );

      const updatedUser = userStore.get(user.id);
      expect(updatedUser?.creatorInfoStorageMode).toBe(CreatorInfoStorageMode.SERVER_ENCRYPTED);
      expect(updatedUser?.creatorInfoBackupUpdatedAt).toBeNull();
      expect(Array.from(vaultStore.values())[0]?.storageMode).toBe(
        CreatorInfoStorageMode.SERVER_ENCRYPTED,
      );
    });

    it('should update storage mode to local_only', async () => {
      const user = createTestUser({
        creatorInfoStorageMode: CreatorInfoStorageMode.SERVER_ENCRYPTED,
      });
      userStore.set(user.id, user);

      await userService.updateCreatorInfoStorageMode(
        user.id,
        CreatorInfoStorageMode.LOCAL_ONLY
      );

      const updatedUser = userStore.get(user.id);
      expect(updatedUser?.creatorInfoStorageMode).toBe(CreatorInfoStorageMode.LOCAL_ONLY);
    });
  });

  describe('creator identity vault CRUD', () => {
    it('should return empty vault status when no backup exists', async () => {
      const user = createTestUser();
      userStore.set(user.id, user);

      const result = await userService.getCreatorIdentityVaultStatus(user.id);

      expect(result.enabled).toBe(false);
      expect(result.hasBackup).toBe(false);
      expect(result.identityHash).toBeNull();
    });

    it('should upsert creator identity vault and update user flags', async () => {
      const user = createTestUser();
      userStore.set(user.id, user);

      const result = await userService.upsertCreatorIdentityVault(user.id, {
        schemaVersion: 'identity_v1',
        identityHash: '0xabc123',
        payloadChecksum: 'checksum-1',
        encryptedPayload: 'encrypted-payload',
      });

      expect(result.enabled).toBe(true);
      expect(result.hasBackup).toBe(true);
      expect(result.schemaVersion).toBe('identity_v1');
      expect(result.identityHash).toBe('0xabc123');

      const updatedUser = userStore.get(user.id);
      expect(updatedUser?.creatorInfoStorageMode).toBe(CreatorInfoStorageMode.SERVER_ENCRYPTED);
      expect(updatedUser?.hasSetupCreatorInfo).toBe(true);
      expect(Array.from(vaultStore.values())).toHaveLength(1);
    });

    it('should recover encrypted payload for an existing backup', async () => {
      const user = createTestUser({
        creatorInfoStorageMode: CreatorInfoStorageMode.SERVER_ENCRYPTED,
        creatorInfoBackupUpdatedAt: new Date(),
      });
      userStore.set(user.id, user);
      vaultStore.set('vault-1', {
        id: 'vault-1',
        userId: user.id,
        storageMode: CreatorInfoStorageMode.SERVER_ENCRYPTED,
        schemaVersion: 'identity_v1',
        identityHash: '0xhash',
        payloadChecksum: 'checksum',
        encryptedPayload: 'encrypted-payload',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as CreatorIdentityVault);

      const result = await userService.recoverCreatorIdentityVault(user.id);

      expect(result.hasBackup).toBe(true);
      expect(result.encryptedPayload).toBe('encrypted-payload');
      expect(result.identityHash).toBe('0xhash');
    });

    it('should delete creator identity vault and reset storage mode', async () => {
      const user = createTestUser({
        creatorInfoStorageMode: CreatorInfoStorageMode.SERVER_ENCRYPTED,
        creatorInfoBackupUpdatedAt: new Date(),
      });
      userStore.set(user.id, user);
      vaultStore.set('vault-1', {
        id: 'vault-1',
        userId: user.id,
        storageMode: CreatorInfoStorageMode.SERVER_ENCRYPTED,
        schemaVersion: 'identity_v1',
        identityHash: '0xhash',
        payloadChecksum: 'checksum',
        encryptedPayload: 'encrypted-payload',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      } as CreatorIdentityVault);

      await userService.deleteCreatorIdentityVault(user.id);

      const updatedUser = userStore.get(user.id);
      const updatedVault = Array.from(vaultStore.values())[0];

      expect(updatedUser?.creatorInfoStorageMode).toBe(CreatorInfoStorageMode.LOCAL_ONLY);
      expect(updatedUser?.creatorInfoBackupUpdatedAt).toBeNull();
      expect(updatedVault.encryptedPayload).toBeNull();
      expect(updatedVault.identityHash).toBeNull();
      expect(updatedVault.deletedAt).toBeInstanceOf(Date);
    });
  });
});
