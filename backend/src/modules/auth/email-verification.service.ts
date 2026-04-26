import {
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RedisService } from '../../providers/redis.service';
import { ResendMailService } from '../../providers/resend-mail.service';
import { User } from '../user/entities/user.entity';

interface EmailVerificationCode {
  email: string;
  code: string;
  expiresAt: number;
  purpose: 'register' | 'reset_password' | 'change_email';
}

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  // 验证码有效期（分钟）
  private readonly CODE_EXPIRY_MINUTES = 10;
  private readonly CODE_LENGTH = 6;

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
    private readonly resendMailService: ResendMailService,
  ) {}

  async sendVerificationCode(
    email: string,
    purpose: 'register' | 'reset_password' | 'change_email' = 'register',
  ): Promise<{ success: boolean; code?: string; message: string }> {
    if (purpose === 'register') {
      const existingUser = await this.userRepository.findOne({
        where: { email },
        select: ['id'],
      });

      if (existingUser) {
        throw new ConflictException('该邮箱已注册，请直接登录');
      }
    }

    const code = this.generateNumericCode(this.CODE_LENGTH);
    const expiresAt = Date.now() + this.CODE_EXPIRY_MINUTES * 60 * 1000;

    const key = `verification:${email}:${purpose}`;
    const data: EmailVerificationCode = { email, code, expiresAt, purpose };

    await this.redisService.set(
      key,
      JSON.stringify(data),
      this.CODE_EXPIRY_MINUTES * 60,
    );

    this.logger.log(`Generated verification code for ${email}`);

    const shouldReturnCode = this.shouldReturnCode();

    if (this.resendMailService.isEnabled()) {
      try {
        await this.resendMailService.sendVerificationCode({
          email,
          code,
          purpose,
          expiryMinutes: this.CODE_EXPIRY_MINUTES,
        });

        return {
          success: true,
          code: shouldReturnCode ? code : undefined,
          message: shouldReturnCode
            ? '验证码已发送到您的邮箱（开发模式同时返回验证码）'
            : '验证码已发送到您的邮箱',
        };
      } catch (error) {
        await this.redisService.del(key);
        throw error;
      }
    }

    if (!shouldReturnCode) {
      await this.redisService.del(key);
      throw new ServiceUnavailableException('邮件服务未配置，暂时无法发送验证码');
    }

    this.logger.warn(`Verification email delivery skipped for ${email}; using development fallback`);

    return {
      success: true,
      code,
      message: '验证码已生成（开发模式）',
    };
  }

  async verifyCode(
    email: string,
    code: string,
    purpose: 'register' | 'reset_password' | 'change_email' = 'register',
  ): Promise<{ valid: boolean; message: string }> {
    const key = `verification:${email}:${purpose}`;
    const stored = await this.redisService.get(key);

    if (!stored) {
      return { valid: false, message: '验证码不存在或已过期' };
    }

    let data: EmailVerificationCode;
    try {
      data = JSON.parse(stored);
    } catch {
      return { valid: false, message: '验证码格式错误' };
    }

    if (Date.now() > data.expiresAt) {
      await this.redisService.del(key);
      return { valid: false, message: '验证码已过期' };
    }

    if (data.code !== code) {
      return { valid: false, message: '验证码错误' };
    }

    await this.redisService.del(key);
    return { valid: true, message: '验证成功' };
  }

  private generateNumericCode(length: number): string {
    const digits = '0123456789';
    let code = '';
    const randomValues = randomBytes(length);
    for (let i = 0; i < length; i++) {
      code += digits[randomValues[i] % digits.length];
    }
    return code;
  }

  private shouldReturnCode(): boolean {
    const isDev = this.configService.get<string>('NODE_ENV', 'development') === 'development';
    const enabled = this.configService.get<string>('EMAIL_DEV_RETURN_CODE', 'true') !== 'false';
    return isDev && enabled;
  }
}
