import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, CreatorInfoStorageMode } from './entities/user.entity';
import { CreatorIdentityVault } from './entities/creator-identity-vault.entity';
import { UpsertCreatorIdentityVaultDto } from './dto/user.dto';
import { UpdateUserProfileDto } from './dto/user.dto';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(CreatorIdentityVault)
    private readonly creatorIdentityVaultRepository: Repository<CreatorIdentityVault>,
  ) {}

  async getUserById(userId: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { id: userId },
      select: ['id', 'email', 'name', 'avatar', 'bio', 'role', 'musicCount', 'certifiedCount', 'favoriteCount', 'followersCount', 'followingCount', 'createdAt'],
    });
  }

  async getCurrentUserProfile(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: [
        'id',
        'email',
        'name',
        'avatar',
        'bio',
        'role',
        'musicCount',
        'certifiedCount',
        'favoriteCount',
        'followersCount',
        'followingCount',
        'creatorInfoStorageMode',
        'creatorInfoBackupUpdatedAt',
        'hasSetupCreatorInfo',
        'createdAt',
      ],
    });

    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    return this.buildCurrentUserProfile(user);
  }

  async getUserProfile(userId: string) {
    const user = await this.getUserById(userId);

    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    return {
      id: user.id,
      name: user.name,
      avatar: user.avatar,
      bio: user.bio,
      musicCount: user.musicCount,
      certifiedCount: user.certifiedCount,
      favoriteCount: user.favoriteCount,
      followersCount: user.followersCount,
      followingCount: user.followingCount,
      createdAt: user.createdAt,
    };
  }

  async updateCurrentUserProfile(userId: string, dto: UpdateUserProfileDto) {
    const user = await this.getCurrentUserEntity(userId);
    const updateData: Partial<User> = {};

    if (dto.name !== undefined) {
      updateData.name = dto.name;
    }

    if (dto.avatar !== undefined) {
      updateData.avatar = dto.avatar;
    }

    if (dto.bio !== undefined) {
      updateData.bio = dto.bio;
    }

    if (Object.keys(updateData).length > 0) {
      await this.userRepository.update({ id: userId }, updateData);

      if (dto.name !== undefined) {
        user.name = dto.name;
      }
      if (dto.avatar !== undefined) {
        user.avatar = dto.avatar;
      }
      if (dto.bio !== undefined) {
        user.bio = dto.bio;
      }
    }

    return this.buildCurrentUserProfile(user);
  }

  async updateCreatorInfoStorageMode(
    userId: string,
    mode: CreatorInfoStorageMode,
  ): Promise<void> {
    const updateResult = await this.userRepository.update(
      { id: userId },
      {
        creatorInfoStorageMode: mode,
      },
    );

    if (!updateResult.affected) {
      throw new NotFoundException('用户不存在');
    }

    await this.creatorIdentityVaultRepository.update(
      { userId },
      { storageMode: mode },
    );
  }

  async getCreatorIdentityVaultStatus(userId: string) {
    const user = await this.getCurrentUserEntity(userId);
    const vault = await this.creatorIdentityVaultRepository.findOne({
      where: { userId },
    });

    return this.buildCreatorIdentityVaultStatus(user, vault);
  }

  async upsertCreatorIdentityVault(
    userId: string,
    dto: UpsertCreatorIdentityVaultDto,
  ) {
    const user = await this.getCurrentUserEntity(userId);
    const now = new Date();

    let vault = await this.creatorIdentityVaultRepository.findOne({
      where: { userId },
    });

    if (!vault) {
      vault = this.creatorIdentityVaultRepository.create({
        userId,
      });
    }

    vault.storageMode = CreatorInfoStorageMode.SERVER_ENCRYPTED;
    vault.schemaVersion = dto.schemaVersion;
    vault.identityHash = dto.identityHash;
    vault.payloadChecksum = dto.payloadChecksum || null;
    vault.encryptedPayload = dto.encryptedPayload;
    vault.deletedAt = null;

    const savedVault = await this.creatorIdentityVaultRepository.save(vault);

    await this.userRepository.update(
      { id: userId },
      {
        creatorInfoStorageMode: CreatorInfoStorageMode.SERVER_ENCRYPTED,
        creatorInfoBackupUpdatedAt: now,
        hasSetupCreatorInfo: true,
      },
    );

    user.creatorInfoStorageMode = CreatorInfoStorageMode.SERVER_ENCRYPTED;
    user.creatorInfoBackupUpdatedAt = now;
    user.hasSetupCreatorInfo = true;

    return this.buildCreatorIdentityVaultStatus(user, savedVault);
  }

  async recoverCreatorIdentityVault(userId: string) {
    const user = await this.getCurrentUserEntity(userId);
    const vault = await this.creatorIdentityVaultRepository.findOne({
      where: { userId },
    });

    if (!vault || !vault.encryptedPayload || vault.deletedAt) {
      throw new NotFoundException('未找到可恢复的创作者身份备份');
    }

    return {
      ...this.buildCreatorIdentityVaultStatus(user, vault),
      encryptedPayload: vault.encryptedPayload,
    };
  }

  async deleteCreatorIdentityVault(userId: string): Promise<void> {
    const user = await this.getCurrentUserEntity(userId);
    const vault = await this.creatorIdentityVaultRepository.findOne({
      where: { userId },
    });
    const now = new Date();

    if (vault) {
      vault.storageMode = CreatorInfoStorageMode.LOCAL_ONLY;
      vault.schemaVersion = null;
      vault.identityHash = null;
      vault.payloadChecksum = null;
      vault.encryptedPayload = null;
      vault.deletedAt = now;
      await this.creatorIdentityVaultRepository.save(vault);
    }

    await this.userRepository.update(
      { id: userId },
      {
        creatorInfoStorageMode: CreatorInfoStorageMode.LOCAL_ONLY,
        creatorInfoBackupUpdatedAt: null,
      },
    );

    user.creatorInfoStorageMode = CreatorInfoStorageMode.LOCAL_ONLY;
    user.creatorInfoBackupUpdatedAt = null;
  }

  private async getCurrentUserEntity(userId: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: [
        'id',
        'email',
        'name',
        'avatar',
        'bio',
        'role',
        'musicCount',
        'certifiedCount',
        'favoriteCount',
        'followersCount',
        'followingCount',
        'creatorInfoStorageMode',
        'creatorInfoBackupUpdatedAt',
        'hasSetupCreatorInfo',
        'createdAt',
      ],
    });

    if (!user) {
      throw new NotFoundException('用户不存在');
    }

    return user;
  }

  private buildCreatorIdentityVaultStatus(
    user: Pick<User, 'creatorInfoStorageMode' | 'creatorInfoBackupUpdatedAt'>,
    vault?: CreatorIdentityVault | null,
  ) {
    const hasBackup = Boolean(vault?.encryptedPayload) && !vault?.deletedAt;

    return {
      enabled: user.creatorInfoStorageMode === CreatorInfoStorageMode.SERVER_ENCRYPTED,
      storageMode: user.creatorInfoStorageMode,
      hasBackup,
      schemaVersion: hasBackup ? (vault?.schemaVersion ?? null) : null,
      identityHash: hasBackup ? (vault?.identityHash ?? null) : null,
      payloadChecksum: hasBackup ? (vault?.payloadChecksum ?? null) : null,
      updatedAt: user.creatorInfoBackupUpdatedAt ?? vault?.updatedAt ?? null,
    };
  }

  private buildCurrentUserProfile(user: User) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      bio: user.bio,
      musicCount: user.musicCount,
      certifiedCount: user.certifiedCount,
      favoriteCount: user.favoriteCount,
      followersCount: user.followersCount,
      followingCount: user.followingCount,
      creatorInfoStorageMode: user.creatorInfoStorageMode,
      creatorInfoBackupUpdatedAt: user.creatorInfoBackupUpdatedAt,
      hasSetupCreatorInfo: user.hasSetupCreatorInfo,
      createdAt: user.createdAt,
    };
  }
}
