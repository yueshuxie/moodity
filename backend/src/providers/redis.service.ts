import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    this.client = new Redis({
      host,
      port,
      password: password || undefined,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    this.client.on('connect', () => {
      this.logger.log('Redis connected');
    });

    this.client.on('error', (error) => {
      this.logger.error('Redis error:', error.message);
    });
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, value);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key);
    return result === 1;
  }

  // Token 黑名单
  async addToBlacklist(token: string, ttlSeconds: number): Promise<void> {
    const key = `blacklist:${token}`;
    await this.set(key, '1', ttlSeconds);
  }

  async isBlacklisted(token: string): Promise<boolean> {
    const key = `blacklist:${token}`;
    return this.exists(key);
  }

  // 限流
  async checkRateLimit(
    key: string,
    max: number,
    ttlSeconds: number,
  ): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
    const rateLimitKey = `ratelimit:${key}`;
    const current = await this.client.incr(rateLimitKey);

    if (current === 1) {
      await this.client.expire(rateLimitKey, ttlSeconds);
    }

    const ttl = await this.client.ttl(rateLimitKey);
    const resetAt = Date.now() + ttl * 1000;

    return {
      allowed: current <= max,
      remaining: Math.max(0, max - current),
      resetAt,
    };
  }

  // 分布式锁
  async acquireLock(
    key: string,
    ttlSeconds: number = 10,
    retryTimes: number = 3,
    retryDelayMs: number = 100,
  ): Promise<boolean> {
    const lockKey = `lock:${key}`;

    for (let i = 0; i < retryTimes; i++) {
      const result = await this.client.set(lockKey, '1', 'EX', ttlSeconds, 'NX');
      if (result === 'OK') {
        return true;
      }
      if (i < retryTimes - 1) {
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      }
    }

    return false;
  }

  async releaseLock(key: string): Promise<void> {
    const lockKey = `lock:${key}`;
    await this.del(lockKey);
  }

  // 缓存
  async cacheSet(key: string, value: any, ttlSeconds: number = 300): Promise<void> {
    const serialized = JSON.stringify(value);
    await this.set(`cache:${key}`, serialized, ttlSeconds);
  }

  async cacheGet<T>(key: string): Promise<T | null> {
    const cached = await this.get(`cache:${key}`);
    if (!cached) {
      return null;
    }
    try {
      return JSON.parse(cached) as T;
    } catch {
      return null;
    }
  }

  async cacheDel(key: string): Promise<void> {
    await this.del(`cache:${key}`);
  }

  // 计数器
  async incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  async decr(key: string): Promise<number> {
    return this.client.decr(key);
  }

  // Hash 操作
  async hset(key: string, field: string, value: string): Promise<void> {
    await this.client.hset(key, field, value);
  }

  async hget(key: string, field: string): Promise<string | null> {
    return this.client.hget(key, field);
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    return this.client.hgetall(key);
  }

  async hdel(key: string, field: string): Promise<void> {
    await this.client.hdel(key, field);
  }

  async hincrby(key: string, field: string, increment: number): Promise<number> {
    return this.client.hincrby(key, field, increment);
  }
}
