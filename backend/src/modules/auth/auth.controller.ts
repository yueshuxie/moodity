import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../../common/guards/rate-limit.guard';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService, AuthResult } from './auth.service';
import { EmailVerificationService } from './email-verification.service';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import {
  RegisterDto,
  LoginDto,
  RefreshTokenDto,
  SendVerificationCodeDto,
  VerifyCodeDto,
} from './dto/auth.dto';
import {
  AuthResponseDto,
  RefreshTokenResponseDto,
  SendVerificationCodeResponseDto,
  VerifyCodeResponseDto,
  MessageResponseDto,
  UserInfoDto,
} from '../../common/dto/response.dto';

@ApiTags('认证')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly emailVerificationService: EmailVerificationService,
  ) {}

  @Public()
  @Post('send-verification-code')
  @HttpCode(HttpStatus.OK)
  @RateLimit(3, 60) // 每分钟最多 3 次
  @UseGuards(RateLimitGuard)
  @ApiOperation({
    summary: '发送邮箱验证码',
    description: '向指定邮箱发送6位数字验证码，验证码有效期为10分钟。在开发模式且启用 EMAIL_DEV_RETURN_CODE 时，验证码会直接在响应中返回。'
  })
  @ApiResponse({
    status: 200,
    description: '验证码已发送',
    type: SendVerificationCodeResponseDto,
    example: {
      success: true,
      code: '123456',
      message: '验证码已发送到您的邮箱（开发模式同时返回验证码）'
    }
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
    example: {
      statusCode: 400,
      message: ['email must be an email'],
      error: 'Bad Request'
    }
  })
  @ApiResponse({
    status: 409,
    description: '注册场景下邮箱已存在',
    example: {
      statusCode: 409,
      message: '该邮箱已注册，请直接登录',
      error: 'Conflict'
    }
  })
  async sendVerificationCode(
    @Body() dto: SendVerificationCodeDto,
  ): Promise<{ success: boolean; code?: string; message: string }> {
    return this.emailVerificationService.sendVerificationCode(
      dto.email,
      dto.purpose || 'register',
    );
  }

  @Public()
  @Post('verify-code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '验证邮箱验证码',
    description: '验证用户输入的验证码是否正确。验证成功后验证码会被删除。'
  })
  @ApiResponse({
    status: 200,
    description: '验证成功',
    type: VerifyCodeResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
    example: {
      statusCode: 400,
      message: ['code must be a string'],
      error: 'Bad Request'
    }
  })
  async verifyCode(
    @Body() dto: VerifyCodeDto,
  ): Promise<{ valid: boolean; message: string }> {
    return this.emailVerificationService.verifyCode(
      dto.email,
      dto.code,
      dto.purpose || 'register',
    );
  }

  @Public()
  @Post('register')
  @RateLimit(5, 60) // 每分钟最多 5 次
  @UseGuards(RateLimitGuard)
  @ApiOperation({
    summary: '用户注册',
    description: '使用邮箱和密码注册新用户。注册前必须先通过 /api/auth/send-verification-code 获取验证码，并在请求中提供 verificationCode。注册成功后自动获得5个灵感值，并生成个人推荐码。提供推荐码可使双方获得额外奖励（被推荐人+15）。'
  })
  @ApiResponse({
    status: 201,
    description: '注册成功',
    type: AuthResponseDto,
    example: {
      accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiLCJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJyb2xlIjoidXNlciIsImlhdCI6MTcwNDA2NzIwMCwiZXhwIjoxNzA0NjcyMDAwfQ.xxxxx',
      refreshToken: '550e8400-e29b-41d4-a716-446655440000',
      expiresIn: 604800,
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        name: '张三',
        email: 'user@example.com',
        avatar: null,
        role: 'user',
        musicCount: 0,
        certifiedCount: 0,
        favoriteCount: 0,
        followersCount: 0,
        followingCount: 0
      }
    }
  })
  @ApiResponse({
    status: 409,
    description: '邮箱已被注册',
    example: {
      statusCode: 409,
      message: '该邮箱已被注册',
      error: 'Conflict'
    }
  })
  @ApiResponse({
    status: 400,
    description: '验证码缺失、错误、过期，或请求参数无效',
    example: {
      statusCode: 400,
      message: '请先验证邮箱，提供验证码',
      error: 'Bad Request'
    }
  })
  async register(@Body() dto: RegisterDto): Promise<AuthResult> {
    // 强制要求验证码
    if (!dto.verificationCode) {
      throw new BadRequestException('请先验证邮箱，提供验证码');
    }

    // 验证验证码
    const result = await this.emailVerificationService.verifyCode(
      dto.email,
      dto.verificationCode,
      'register',
    );
    if (!result.valid) {
      throw new BadRequestException(result.message);
    }

    return this.authService.register(dto.name, dto.email, dto.password, dto.referralCode);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @RateLimit(10, 60) // 每分钟最多 10 次
  @UseGuards(RateLimitGuard)
  @ApiOperation({
    summary: '用户登录',
    description: '使用邮箱和密码登录。登录成功后返回访问令牌和刷新令牌。'
  })
  @ApiResponse({
    status: 200,
    description: '登录成功',
    type: AuthResponseDto,
    example: {
      accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiLCJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJyb2xlIjoidXNlciIsImlhdCI6MTcwNDA2NzIwMCwiZXhwIjoxNzA0NjcyMDAwfQ.xxxxx',
      refreshToken: '550e8400-e29b-41d4-a716-446655440000',
      expiresIn: 604800,
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        name: '张三',
        email: 'user@example.com',
        avatar: 'https://example.com/avatar.jpg',
        role: 'user',
        musicCount: 10,
        certifiedCount: 5,
        favoriteCount: 20,
        followersCount: 100,
        followingCount: 50
      }
    }
  })
  @ApiResponse({
    status: 401,
    description: '邮箱或密码错误',
    example: {
      statusCode: 401,
      message: '邮箱或密码错误',
      error: 'Unauthorized'
    }
  })
  async login(@Body() dto: LoginDto): Promise<AuthResult> {
    return this.authService.login(dto.email, dto.password);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: '退出登录',
    description: '退出登录并撤销刷新令牌。需要在请求头中携带 Bearer Token，在请求体中提供刷新令牌。'
  })
  @ApiResponse({
    status: 200,
    description: '退出成功',
    type: MessageResponseDto,
    example: { message: '退出成功' }
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
    example: {
      statusCode: 401,
      message: 'Unauthorized',
      error: 'Unauthorized'
    }
  })
  async logout(
    @CurrentUser() user: CurrentUserData,
    @Body() body: RefreshTokenDto,
  ): Promise<{ message: string }> {
    await this.authService.logout(user.id, body.refreshToken);
    return { message: '退出成功' };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '刷新访问令牌',
    description: '使用刷新令牌获取新的访问令牌。刷新令牌有效期为30天。'
  })
  @ApiResponse({
    status: 200,
    description: '刷新成功',
    type: RefreshTokenResponseDto,
    example: {
      accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiLCJlbWFpbCI6InVzZXJAZXhhbXBsZS5jb20iLCJyb2xlIjoidXNlciIsImlhdCI6MTcwNDA2NzIwMCwiZXhwIjoxNzA0NjcyMDAwfQ.xxxxx',
      expiresIn: 604800
    }
  })
  @ApiResponse({
    status: 401,
    description: '刷新令牌无效或已过期',
    example: {
      statusCode: 401,
      message: '无效的刷新令牌',
      error: 'Unauthorized'
    }
  })
  async refresh(
    @Body() dto: RefreshTokenDto,
  ): Promise<{ accessToken: string; expiresIn: number }> {
    return this.authService.refreshAccessToken(dto.refreshToken);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '获取当前用户信息',
    description: '获取当前登录用户的详细信息，包括用户基本信息和统计数据。'
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: UserInfoDto,
    example: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: '张三',
      email: 'user@example.com',
      avatar: 'https://example.com/avatar.jpg',
      role: 'user',
      musicCount: 10,
      certifiedCount: 5,
      favoriteCount: 20,
      followersCount: 100,
      followingCount: 50
    }
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
    example: {
      statusCode: 401,
      message: 'Unauthorized',
      error: 'Unauthorized'
    }
  })
  async getCurrentUser(@CurrentUser() user: CurrentUserData) {
    return user;
  }

  @Delete('account')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({
    summary: '删除账号',
    description: '永久删除当前用户账号。此操作不可逆，用户数据将被匿名化处理。'
  })
  @ApiResponse({
    status: 200,
    description: '账号已删除',
    type: MessageResponseDto,
    example: { message: '账号已删除' }
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
    example: {
      statusCode: 401,
      message: 'Unauthorized',
      error: 'Unauthorized'
    }
  })
  async deleteAccount(@CurrentUser() user: CurrentUserData): Promise<{ message: string }> {
    await this.authService.deleteAccount(user.id);
    return { message: '账号已删除' };
  }
}
