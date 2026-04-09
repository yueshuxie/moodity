import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import { MusicResonance } from './entities/music-resonance.entity';
import { MusicFavorite } from './entities/music-favorite.entity';
import { UserFollow } from './entities/user-follow.entity';
import { Music, MusicVisibility, ModerationStatus } from '../music/entities/music.entity';
import { User } from '../user/entities/user.entity';

@Injectable()
export class SocialService {
  constructor(
    @InjectRepository(MusicResonance)
    private readonly resonanceRepository: Repository<MusicResonance>,
    @InjectRepository(MusicFavorite)
    private readonly favoriteRepository: Repository<MusicFavorite>,
    @InjectRepository(UserFollow)
    private readonly followRepository: Repository<UserFollow>,
    @InjectRepository(Music)
    private readonly musicRepository: Repository<Music>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  // ==================== 共鸣 ====================

  async createResonance(userId: string, musicId: string): Promise<void> {
    // 检查音乐是否存在且可访问
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    // 检查是否已共鸣
    const existing = await this.resonanceRepository.findOne({
      where: { userId, musicId },
    });

    if (existing) {
      throw new BadRequestException('已经共鸣过了');
    }

    // 创建共鸣
    const resonance = this.resonanceRepository.create({
      userId,
      musicId,
    });

    await this.resonanceRepository.save(resonance);

    // 更新计数
    await this.musicRepository.increment(
      { id: musicId },
      'resonanceCount',
      1,
    );
  }

  async removeResonance(userId: string, musicId: string): Promise<void> {
    const resonance = await this.resonanceRepository.findOne({
      where: { userId, musicId },
    });

    if (!resonance) {
      throw new NotFoundException('未共鸣过');
    }

    await this.resonanceRepository.remove(resonance);

    // 更新计数
    await this.musicRepository.decrement(
      { id: musicId },
      'resonanceCount',
      1,
    );
  }

  async getRecentResonators(musicId: string, limit = 6) {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
      select: ['id', 'visibility', 'moderationStatus'],
    });

    if (
      !music ||
      music.visibility !== MusicVisibility.PUBLIC ||
      music.moderationStatus === ModerationStatus.REMOVED
    ) {
      throw new NotFoundException('音乐不存在');
    }

    const items = await this.resonanceRepository
      .createQueryBuilder('resonance')
      .innerJoin('resonance.user', 'user')
      .select([
        'user.id AS id',
        'user.name AS name',
        'user.avatar AS avatar',
        'resonance.createdAt AS "resonatedAt"',
      ])
      .where('resonance.musicId = :musicId', { musicId })
      .orderBy('resonance.createdAt', 'DESC')
      .limit(limit)
      .getRawMany<{
        id: string;
        name: string;
        avatar: string | null;
        resonatedAt: Date;
      }>();

    return {
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        avatar: item.avatar,
        resonatedAt: item.resonatedAt,
      })),
    };
  }

  // ==================== 收藏 ====================

  async createFavorite(userId: string, musicId: string): Promise<void> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    const existing = await this.favoriteRepository.findOne({
      where: { userId, musicId },
    });

    if (existing) {
      throw new BadRequestException('已经收藏过了');
    }

    const favorite = this.favoriteRepository.create({
      userId,
      musicId,
    });

    await this.favoriteRepository.save(favorite);

    // 更新计数
    await this.musicRepository.increment({ id: musicId }, 'favoriteCount', 1);
    await this.userRepository.increment({ id: userId }, 'favoriteCount', 1);
  }

  async removeFavorite(userId: string, musicId: string): Promise<void> {
    const favorite = await this.favoriteRepository.findOne({
      where: { userId, musicId },
    });

    if (!favorite) {
      throw new NotFoundException('未收藏过');
    }

    await this.favoriteRepository.remove(favorite);

    await this.musicRepository.decrement({ id: musicId }, 'favoriteCount', 1);
    await this.userRepository.decrement({ id: userId }, 'favoriteCount', 1);
  }

  // ==================== 关注 ====================

  async createFollow(followerId: string, followingId: string): Promise<void> {
    if (followerId === followingId) {
      throw new BadRequestException('不能关注自己');
    }

    const targetUser = await this.userRepository.findOne({
      where: { id: followingId },
    });

    if (!targetUser) {
      throw new NotFoundException('用户不存在');
    }

    const existing = await this.followRepository.findOne({
      where: { followerId, followingId },
    });

    if (existing) {
      throw new BadRequestException('已经关注过了');
    }

    const follow = this.followRepository.create({
      followerId,
      followingId,
    });

    await this.followRepository.save(follow);

    // 更新计数
    await this.userRepository.increment({ id: followerId }, 'followingCount', 1);
    await this.userRepository.increment({ id: followingId }, 'followersCount', 1);
  }

  async removeFollow(followerId: string, followingId: string): Promise<void> {
    const follow = await this.followRepository.findOne({
      where: { followerId, followingId },
    });

    if (!follow) {
      throw new NotFoundException('未关注过');
    }

    await this.followRepository.remove(follow);

    await this.userRepository.decrement({ id: followerId }, 'followingCount', 1);
    await this.userRepository.decrement({ id: followingId }, 'followersCount', 1);
  }

  // ==================== 列表查询 ====================

  async getFollowers(userId: string, page = 1, pageSize = 20) {
    const [items, total] = await this.followRepository.findAndCount({
      where: { followingId: userId },
      relations: ['follower'],
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
    });

    return {
      items: items.map((f) => ({
        id: f.follower.id,
        name: f.follower.name,
        avatar: f.follower.avatar,
        followedAt: f.createdAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  async getFollowing(userId: string, page = 1, pageSize = 20) {
    const [items, total] = await this.followRepository.findAndCount({
      where: { followerId: userId },
      relations: ['following'],
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { createdAt: 'DESC' },
    });

    return {
      items: items.map((f) => ({
        id: f.following.id,
        name: f.following.name,
        avatar: f.following.avatar,
        followedAt: f.createdAt,
      })),
      total,
      page,
      pageSize,
    };
  }
}
