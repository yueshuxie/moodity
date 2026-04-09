import { SetMetadata } from '@nestjs/common';

export const RATE_LIMIT_KEY = 'rate_limit';

export interface RateLimitConfig {
  max: number; // 最大请求数
  ttl: number; // 时间窗口（秒）
}

/**
 * 限流装饰器
 * @param max 最大请求数
 * @param ttl 时间窗口（秒），默认 60 秒
 *
 * @example
 * @RateLimit(5, 60) // 每分钟最多 5 次
 */
export const RateLimit = (max: number, ttl: number = 60): MethodDecorator & ClassDecorator => {
  return SetMetadata(RATE_LIMIT_KEY, { max, ttl } as RateLimitConfig);
};
