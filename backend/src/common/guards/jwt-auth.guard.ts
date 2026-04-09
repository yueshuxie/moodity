import { Injectable, ExecutionContext, UnauthorizedException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  private readonly logger = new Logger(JwtAuthGuard.name);

  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      const request = context.switchToHttp().getRequest();
      const authHeader = request.headers?.authorization;

      // 公开接口默认允许匿名访问；如果客户端主动带了 Bearer Token，
      // 仍然执行 JWT 解析，这样 /api/musics?type=my 这类接口能拿到当前用户。
      if (!authHeader) {
        this.logger.debug('[Public route] No auth header, allowing anonymous access');
        return true;
      }
    }

    return super.canActivate(context);
  }

  handleRequest(err: any, user: any) {
    if (err || !user) {
      throw err || new UnauthorizedException('请先登录');
    }

    this.logger.debug(`[JwtAuthGuard] User authenticated: ${user.id}`);
    return user;
  }
}
