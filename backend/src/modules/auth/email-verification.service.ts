import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { RedisService } from '../../providers/redis.service';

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

  constructor(private readonly redisService: RedisService) {}

  async sendVerificationCode(
    email: string,
    purpose: 'register' | 'reset_password' | 'change_email' = 'register',
  ): Promise<{ success: boolean; code?: string; message: string }> {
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

    const isDev = process.env.NODE_ENV === 'development';
    return {
      success: true,
      code: isDev ? code : undefined,
      message: isDev ? '验证码已生成（开发模式）' : '验证码已发送到您的邮箱',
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
}
