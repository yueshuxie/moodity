import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RedisService } from '../../providers/redis.service';
import { IpUtil } from '../utils/ip.util';
import { RATE_LIMIT_KEY, RateLimitConfig } from '../decorators/rate-limit.decorator';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly redisService: RedisService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 从装饰器获取限流配置
    const config = this.reflector.getAllAndOverride<RateLimitConfig>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // 如果没有配置限流，直接通过
    if (!config) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const ip = IpUtil.getIpAddress(request);
    const endpoint = request.route?.path || request.url.split('?')[0];

    // 限流键：endpoint + IP
    const key = `ratelimit:${endpoint}:${ip}`;

    const result = await this.redisService.checkRateLimit(key, config.max, config.ttl);

    if (!result.allowed) {
      const retryAfter = Math.ceil((result.resetAt - Date.now()) / 1000);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: '请求过于频繁，请稍后再试',
          retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
