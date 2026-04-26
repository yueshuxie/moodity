import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError, AxiosInstance } from 'axios';

type VerificationPurpose = 'register' | 'reset_password' | 'change_email';

interface ResendSendEmailResponse {
  id?: string;
  error?: {
    message?: string;
    name?: string;
  };
}

@Injectable()
export class ResendMailService {
  private readonly logger = new Logger(ResendMailService.name);
  private readonly http: AxiosInstance;
  private readonly provider: string;
  private readonly apiKey: string;
  private readonly from: string;
  private readonly replyTo?: string;

  constructor(private readonly configService: ConfigService) {
    this.provider = this.configService.get<string>('EMAIL_PROVIDER', 'mock').toLowerCase();
    this.apiKey = this.configService.get<string>('RESEND_API_KEY', '').trim();
    this.from = this.configService.get<string>('RESEND_FROM', '').trim();
    this.replyTo = this.configService.get<string>('RESEND_REPLY_TO', '').trim() || undefined;

    this.http = axios.create({
      baseURL: this.configService.get<string>('RESEND_API_URL', 'https://api.resend.com'),
      timeout: this.configService.get<number>('RESEND_SEND_TIMEOUT_MS', 10000),
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  isEnabled(): boolean {
    return this.provider === 'resend';
  }

  assertConfigured(): void {
    if (!this.isEnabled()) {
      throw new ServiceUnavailableException('邮件服务未启用');
    }

    if (!this.apiKey || !this.from) {
      throw new ServiceUnavailableException('Resend 邮件服务配置不完整');
    }
  }

  async sendVerificationCode(params: {
    email: string;
    code: string;
    purpose: VerificationPurpose;
    expiryMinutes: number;
  }): Promise<{ id?: string }> {
    this.assertConfigured();

    const subject = this.buildSubject(params.purpose);
    const html = this.buildHtml(params.code, params.expiryMinutes, params.purpose);
    const text = this.buildText(params.code, params.expiryMinutes, params.purpose);

    try {
      const { data } = await this.http.post<ResendSendEmailResponse>(
        '/emails',
        {
          from: this.from,
          to: [params.email],
          reply_to: this.replyTo,
          subject,
          html,
          text,
        },
        {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
        },
      );

      if (data?.error?.message) {
        this.logger.error(`Resend API rejected email to ${params.email}: ${data.error.message}`);
        throw new InternalServerErrorException(`邮件发送失败: ${data.error.message}`);
      }

      this.logger.log(`Verification email queued for ${params.email} (${data.id ?? 'no-id'})`);
      return { id: data.id };
    } catch (error) {
      throw this.translateError(error, params.email);
    }
  }

  private buildSubject(purpose: VerificationPurpose): string {
    switch (purpose) {
      case 'reset_password':
        return 'Moodity 重置密码验证码';
      case 'change_email':
        return 'Moodity 更换邮箱验证码';
      case 'register':
      default:
        return 'Moodity 注册验证码';
    }
  }

  private buildText(code: string, expiryMinutes: number, purpose: VerificationPurpose): string {
    return [
      this.buildPurposeLead(purpose),
      '',
      `验证码：${code}`,
      `有效期：${expiryMinutes} 分钟`,
      '',
      '如果这不是你的操作，请忽略本邮件。',
      'Moodity',
    ].join('\n');
  }

  private buildHtml(code: string, expiryMinutes: number, purpose: VerificationPurpose): string {
    const lead = this.buildPurposeLead(purpose);

    return `
      <div style="font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6; padding: 24px;">
        <h2 style="margin: 0 0 16px; font-size: 20px;">Moodity 邮箱验证</h2>
        <p style="margin: 0 0 16px;">${lead}</p>
        <div style="display: inline-block; padding: 14px 18px; border-radius: 12px; background: #f3f4f6; border: 1px solid #d1d5db; font-size: 28px; font-weight: 700; letter-spacing: 6px;">
          ${code}
        </div>
        <p style="margin: 16px 0 0;">有效期：${expiryMinutes} 分钟</p>
        <p style="margin: 16px 0 0; color: #6b7280;">如果这不是你的操作，请忽略本邮件。</p>
      </div>
    `.trim();
  }

  private buildPurposeLead(purpose: VerificationPurpose): string {
    switch (purpose) {
      case 'reset_password':
        return '你正在重置 Moodity 账号密码，请使用下面的验证码完成操作。';
      case 'change_email':
        return '你正在更换 Moodity 账号邮箱，请使用下面的验证码完成操作。';
      case 'register':
      default:
        return '欢迎注册 Moodity，请使用下面的验证码完成邮箱验证。';
    }
  }

  private translateError(error: unknown, email: string): Error {
    if (axios.isAxiosError(error)) {
      return this.translateAxiosError(error, email);
    }

    if (error instanceof Error) {
      this.logger.error(`Failed to send verification email to ${email}: ${error.message}`);
      return error;
    }

    this.logger.error(`Failed to send verification email to ${email}: unknown error`);
    return new ServiceUnavailableException('邮件发送服务暂时不可用，请稍后重试');
  }

  private translateAxiosError(error: AxiosError, email: string): Error {
    const status = error.response?.status;
    const payload = error.response?.data as { message?: string; error?: string; name?: string } | undefined;
    const message = payload?.message || payload?.error || error.message || 'Unknown resend error';

    this.logger.error(`Resend request failed for ${email} (${status ?? 'network'}): ${message}`);

    switch (status) {
      case 400:
      case 401:
      case 403:
      case 422:
        return new ServiceUnavailableException(`邮件服务配置异常: ${message}`);
      case 429:
      case 500:
      case 502:
      case 503:
      case 504:
      default:
        return new ServiceUnavailableException(`邮件发送失败，请稍后重试 (${message})`);
    }
  }
}
