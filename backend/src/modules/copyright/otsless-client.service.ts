import {
  BadGatewayException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError, AxiosInstance } from 'axios';

interface ClaimAuthorizationPayload {
  ruid: string;
  claimant: string;
  validAfter: string;
  validBefore: string;
  nonce: string;
}

interface PublishAuthorizationPayload extends ClaimAuthorizationPayload {
  auid: string;
  puid: string;
}

interface RelayJobResponse {
  jobId: string;
  status: string;
}

export interface OtslessRelayJobDetail {
  jobId: string;
  method: string;
  status: string;
  txHash?: string;
  errorCode?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class OtslessClientService {
  private readonly logger = new Logger(OtslessClientService.name);
  private readonly http: AxiosInstance;
  private readonly relayProvider: string;

  constructor(private readonly configService: ConfigService) {
    this.relayProvider = this.configService.get<string>('COPYRIGHT_RELAY_PROVIDER', 'local');

    this.http = axios.create({
      baseURL: this.configService.get<string>('OTSLESS_BASE_URL', 'http://127.0.0.1:3041'),
      timeout: this.configService.get<number>('OTSLESS_TIMEOUT_MS', 10000),
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': this.configService.get<string>('OTSLESS_API_KEY', ''),
      },
    });
  }

  isEnabled(): boolean {
    return this.relayProvider === 'otsless';
  }

  async enqueueClaim(params: {
    authorization: ClaimAuthorizationPayload;
    signature: string;
  }): Promise<RelayJobResponse> {
    const path = this.configService.get<string>('OTSLESS_RELAY_CLAIM_PATH', '/api/v1/relay/claim');

    try {
      const { data } = await this.http.post<RelayJobResponse>(path, params);
      return data;
    } catch (error) {
      throw this.translateError(error, 'enqueue claim relay job');
    }
  }

  async enqueuePublish(params: {
    authorization: PublishAuthorizationPayload;
    signature: string;
  }): Promise<RelayJobResponse> {
    const path = this.configService.get<string>('OTSLESS_RELAY_PUBLISH_PATH', '/api/v1/relay/publish');

    try {
      const { data } = await this.http.post<RelayJobResponse>(path, params);
      return data;
    } catch (error) {
      throw this.translateError(error, 'enqueue publish relay job');
    }
  }

  async getRelayJob(jobId: string): Promise<OtslessRelayJobDetail> {
    const basePath = this.configService.get<string>('OTSLESS_RELAY_JOB_PATH', '/api/v1/relay/jobs');

    try {
      const { data } = await this.http.get<OtslessRelayJobDetail>(`${basePath}/${jobId}`);
      return data;
    } catch (error) {
      throw this.translateError(error, `fetch otsless relay job ${jobId}`);
    }
  }

  private translateError(error: unknown, action: string): Error {
    if (axios.isAxiosError(error)) {
      return this.translateAxiosError(error, action);
    }

    if (error instanceof Error) {
      return error;
    }

    return new InternalServerErrorException(`Failed to ${action}`);
  }

  private translateAxiosError(error: AxiosError, action: string): Error {
    const status = error.response?.status;
    const payload = error.response?.data as { error?: string; message?: string } | undefined;
    const message = payload?.error || payload?.message || error.message || `Failed to ${action}`;

    this.logger.warn(`OTSLess ${action} failed (${status ?? 'network'}): ${message}`);

    switch (status) {
      case 401:
        return new UnauthorizedException(`OTSLess authentication failed: ${message}`);
      case 403:
        return new ForbiddenException(`OTSLess rejected the request: ${message}`);
      case 429:
        return new HttpException(
          `OTSLess rate limit exceeded: ${message}`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      case 400:
      case 404:
      case 409:
      case 422:
        return new BadGatewayException(`OTSLess request rejected: ${message}`);
      case 500:
      case 502:
      case 503:
      case 504:
        return new ServiceUnavailableException(`OTSLess unavailable: ${message}`);
      default:
        return new BadGatewayException(`Failed to ${action}: ${message}`);
    }
  }
}
