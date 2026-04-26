import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
  forwardRef,
  Inject,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { User } from '../user/entities/user.entity';
import { RefreshToken } from '../user/entities/refresh-token.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, EntityManager } from 'typeorm';
import { UserRole } from '../user/entities/user.entity';
import { CreditsService } from '../credits/credits.service';
import { MusicVisibility } from '../music/entities/music.entity';
import { CreatorInfoStorageMode } from '../user/entities/enums';
import { UserWalletBinding } from '../user/entities/user-wallet-binding.entity';
import { MusicFavorite } from '../social/entities/music-favorite.entity';
import { MusicResonance } from '../social/entities/music-resonance.entity';
import { UserFollow } from '../social/entities/user-follow.entity';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: Partial<User>;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
    @Inject(forwardRef(() => CreditsService))
    private readonly creditsService: CreditsService,
  ) {}

  async register(
    name: string,
    email: string,
    password: string,
    referralCode?: string,
  ): Promise<AuthResult> {
    this.logger.log(`Registration started for ${email}`);

    // 检查邮箱是否已存在
    const existingUser = await this.userRepository.findOne({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('该邮箱已被注册');
    }

    // 哈希密码
    const passwordHash = await bcrypt.hash(password, 12);

    // 使用事务确保用户创建和灵感值初始化的原子性
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 创建用户
      const user = queryRunner.manager.create(User, {
        name,
        email,
        passwordHash,
        role: UserRole.USER,
      });

      await queryRunner.manager.save(user);

      // 初始化灵感值（同一事务）
      await this.creditsService.initializeCredits(user.id, referralCode, queryRunner.manager);

      // 在同一事务中创建 refresh token，避免提交后立即跨连接写入时出现外键可见性问题
      const authResult = await this.generateAuthResult(user, queryRunner.manager);

      await queryRunner.commitTransaction();
      this.logger.log(`Registration succeeded for ${email} (userId=${user.id})`);

      return authResult;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(`Registration failed for ${email}: ${error.message}`);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async login(email: string, password: string): Promise<AuthResult> {
    // 查找用户
    const user = await this.userRepository.findOne({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    // 验证密码
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException('邮箱或密码错误');
    }

    // 更新最后登录时间
    user.lastLoginAt = new Date();
    await this.userRepository.save(user);

    // 生成 tokens
    return this.generateAuthResult(user);
  }

  async refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; expiresIn: number }> {
    // 查找 refresh token
    const tokenHash = this.hashToken(refreshToken);
    const storedToken = await this.refreshTokenRepository.findOne({
      where: { tokenHash },
      relations: ['user'],
    });

    if (!storedToken || storedToken.revoked) {
      throw new UnauthorizedException('无效的刷新令牌');
    }

    if (new Date() > storedToken.expiresAt) {
      throw new UnauthorizedException('刷新令牌已过期');
    }

    // 生成新的 access token
    const payload: JwtPayload = {
      sub: storedToken.user.id,
      email: storedToken.user.email,
      role: storedToken.user.role,
    };

    const accessToken = this.jwtService.sign(payload);
    const expiresIn = this.getTokenExpiresInSeconds();

    return { accessToken, expiresIn };
  }

  async logout(userId: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      // 撤销特定的 refresh token
      const tokenHash = this.hashToken(refreshToken);
      await this.refreshTokenRepository.update(
        { tokenHash, userId },
        { revoked: true, revokedAt: new Date(), revokedReason: 'user_logout' },
      );
    } else {
      // 撤销该用户的所有 refresh tokens
      await this.refreshTokenRepository.update(
        { userId, revoked: false },
        { revoked: true, revokedAt: new Date(), revokedReason: 'user_logout_all' },
      );
    }
  }

  async deleteAccount(userId: string): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const now = new Date();

      // 撤销所有 refresh tokens
      await queryRunner.manager.update(
        RefreshToken,
        { userId, revoked: false },
        { revoked: true, revokedAt: now, revokedReason: 'account_deleted' },
      );

      // 取消自己作品的对外分享并转为私有
      await queryRunner.manager.query(
        `
          UPDATE musics
          SET visibility = $1,
              "publishedAt" = NULL,
              "isCertified" = false,
              "certificateId" = NULL
          WHERE "authorId" = $2
        `,
        [MusicVisibility.PRIVATE, userId],
      );
      await queryRunner.manager.query(
        `
          UPDATE music_share_links
          SET "revokedAt" = $1
          WHERE "revokedAt" IS NULL
            AND "musicId" IN (SELECT id FROM musics WHERE "authorId" = $2)
        `,
        [now, userId],
      );

      // 删除社交关系
      await queryRunner.manager.delete(MusicFavorite, { userId });
      await queryRunner.manager.delete(MusicResonance, { userId });
      await queryRunner.manager.delete(UserFollow, { followerId: userId });
      await queryRunner.manager.delete(UserFollow, { followingId: userId });

      // 清理钱包与创作者身份备份
      await queryRunner.manager.delete(UserWalletBinding, { userId });
      await queryRunner.manager.query(
        `
          UPDATE creator_identity_vault
          SET "encryptedPayload" = NULL,
              "schemaVersion" = NULL,
              "identityHash" = NULL,
              "payloadChecksum" = NULL,
              "storageMode" = $1,
              "updatedAt" = $2,
              "deletedAt" = $2
          WHERE "userId" = $3
        `,
        [CreatorInfoStorageMode.LOCAL_ONLY, now, userId],
      );

      // 软删除用户（保留最小审计痕迹）
      await queryRunner.manager.query(
        `
          UPDATE users
          SET email = $1,
              name = $2,
              "passwordHash" = '',
              avatar = NULL,
              bio = NULL,
              "isActive" = false,
              "walletAddress" = NULL,
              "creatorInfoStorageMode" = $3,
              "creatorInfoBackupUpdatedAt" = NULL,
              "hasSetupCreatorInfo" = false,
              "musicCount" = 0,
              "certifiedCount" = 0,
              "favoriteCount" = 0,
              "followersCount" = 0,
              "followingCount" = 0,
              "lastLoginAt" = NULL
          WHERE id = $4
        `,
        [
          `deleted_${userId}@deleted.com`,
          '已删除用户',
          CreatorInfoStorageMode.LOCAL_ONLY,
          userId,
        ],
      );

      await queryRunner.commitTransaction();
      this.logger.log(`Account deleted: ${userId}`);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async validateUser(payload: JwtPayload): Promise<User | null> {
    return this.userRepository.findOne({
      where: { id: payload.sub },
      select: ['id', 'email', 'name', 'role', 'avatar', 'musicCount', 'certifiedCount', 'favoriteCount', 'followersCount', 'followingCount'],
    });
  }

  private async generateAuthResult(
    user: User,
    entityManager?: EntityManager,
  ): Promise<AuthResult> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = uuidv4();
    const expiresIn = this.getTokenExpiresInSeconds();

    // 存储 refresh token
    const refreshTokenRepo = entityManager
      ? entityManager.getRepository(RefreshToken)
      : this.refreshTokenRepository;

    const refreshTokenEntity = refreshTokenRepo.create({
      userId: user.id,
      tokenHash: this.hashToken(refreshToken),
      expiresAt: new Date(Date.now() + this.getRefreshTokenExpiresInMs()),
    });

    await refreshTokenRepo.save(refreshTokenEntity);

    return {
      accessToken,
      refreshToken,
      expiresIn,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
        musicCount: user.musicCount,
        certifiedCount: user.certifiedCount,
        favoriteCount: user.favoriteCount,
        followersCount: user.followersCount,
        followingCount: user.followingCount,
      },
    };
  }

  private hashToken(token: string): string {
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private getTokenExpiresInSeconds(): number {
    const expiresIn = this.configService.get<string>('JWT_EXPIRES_IN', '7d');
    return this.parseTimeToSeconds(expiresIn);
  }

  private getRefreshTokenExpiresInMs(): number {
    const expiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '30d');
    return this.parseTimeToMs(expiresIn);
  }

  private parseTimeToSeconds(timeStr: string): number {
    const unit = timeStr.slice(-1);
    const value = parseInt(timeStr.slice(0, -1));

    switch (unit) {
      case 's':
        return value;
      case 'm':
        return value * 60;
      case 'h':
        return value * 3600;
      case 'd':
        return value * 86400;
      default:
        return 604800; // 7 days default
    }
  }

  private parseTimeToMs(timeStr: string): number {
    return this.parseTimeToSeconds(timeStr) * 1000;
  }
}
