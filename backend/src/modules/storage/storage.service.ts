import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl as getAwsSignedUrl } from '@aws-sdk/s3-request-presigner';
import * as crypto from 'crypto';

type StorageProvider = 's3' | 'mock';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly provider: StorageProvider;
  private readonly endpoint: string;
  private readonly accessKey: string;
  private readonly secretKey: string;
  private readonly bucket: string;
  private readonly cdnUrl: string;
  private readonly publicBaseUrl: string;
  private readonly region: string;
  private readonly forcePathStyle: boolean;
  private readonly s3Client?: S3Client;

  constructor(private readonly configService: ConfigService) {
    this.provider = this.resolveProvider();
    this.endpoint = this.readConfig('AWS_S3_ENDPOINT', 'STORAGE_ENDPOINT');
    this.accessKey = this.readConfig('AWS_ACCESS_KEY_ID', 'STORAGE_ACCESS_KEY');
    this.secretKey = this.readConfig('AWS_SECRET_ACCESS_KEY', 'STORAGE_SECRET_KEY');
    this.bucket = this.readConfig('AWS_S3_BUCKET', 'STORAGE_BUCKET', 'emotion-music');
    this.cdnUrl = this.readConfig('AWS_S3_CDN_URL', 'STORAGE_CDN_URL');
    this.publicBaseUrl = this.readConfig(
      'AWS_S3_PUBLIC_BASE_URL',
      'STORAGE_PUBLIC_BASE_URL',
    );
    this.region = this.readConfig('AWS_REGION', 'AWS_S3_REGION', 'us-east-1');
    this.forcePathStyle = this.parseBoolean(
      this.readConfig('AWS_S3_FORCE_PATH_STYLE', 'STORAGE_FORCE_PATH_STYLE'),
      !!this.endpoint,
    );

    if (this.provider === 's3') {
      this.s3Client = new S3Client({
        region: this.region,
        endpoint: this.endpoint || undefined,
        forcePathStyle: this.forcePathStyle,
        credentials:
          this.accessKey && this.secretKey
            ? {
                accessKeyId: this.accessKey,
                secretAccessKey: this.secretKey,
              }
            : undefined,
      });
    }

    this.logger.log(`Storage provider: ${this.provider}`);
  }

  async uploadAudio(
    audioBuffer: Buffer,
    filename: string,
    mimeType: string = 'audio/mpeg',
  ): Promise<{
    key: string;
    url: string;
    cdnUrl: string;
  }> {
    if (!audioBuffer?.length) {
      throw new BadRequestException('Audio buffer is empty');
    }

    const key = this.generateStorageKey('audio', filename);
    this.logger.log(`Uploading audio: ${key}, size: ${audioBuffer.length}`);

    if (this.provider === 'mock') {
      const url = this.buildObjectUrl(key);
      return {
        key,
        url,
        cdnUrl: this.buildCdnUrl(key) || url,
      };
    }

    await this.getS3Client().send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: audioBuffer,
        ContentType: mimeType,
      }),
    );

    const url = this.buildObjectUrl(key);
    return {
      key,
      url,
      cdnUrl: this.buildCdnUrl(key) || url,
    };
  }

  async generateSignedUrl(
    key: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    if (!key) {
      throw new BadRequestException('Storage key is required');
    }

    if (this.provider === 'mock') {
      return this.buildObjectUrl(key);
    }

    return getAwsSignedUrl(
      this.getS3Client(),
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
      { expiresIn },
    );
  }

  async generateDownloadSignedUrl(
    key: string,
    filename: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    if (!key) {
      throw new BadRequestException('Storage key is required');
    }

    if (this.provider === 'mock') {
      return this.buildObjectUrl(key);
    }

    const safeFilename = this.buildDownloadFilename(filename);

    return getAwsSignedUrl(
      this.getS3Client(),
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentDisposition: this.buildContentDisposition(safeFilename),
      }),
      { expiresIn },
    );
  }

  async getDownloadUrl(
    key: string | undefined,
    url: string | undefined,
    filename: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    const resolvedKey = key || this.extractStorageKey(url);

    if (!resolvedKey) {
      if (!url) {
        throw new BadRequestException('url 或 key 不能为空');
      }

      return url;
    }

    if (this.provider === 'mock') {
      return this.buildObjectUrl(resolvedKey);
    }

    return this.generateDownloadSignedUrl(resolvedKey, filename, expiresIn);
  }

  async getReadableUrl(
    key?: string,
    url?: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    const resolvedKey = key || this.extractStorageKey(url);

    if (!resolvedKey) {
      if (!url) {
        throw new BadRequestException('url 或 key 不能为空');
      }

      return url;
    }

    if (this.provider === 'mock') {
      return this.buildObjectUrl(resolvedKey);
    }

    return this.generateSignedUrl(resolvedKey, expiresIn);
  }

  async generatePresignedUploadUrl(
    filename: string,
    contentType: string,
    expiresIn: number = 3600,
  ): Promise<{
    uploadUrl: string;
    key: string;
    url: string;
    cdnUrl: string;
    expiresAt: string;
  }> {
    if (!filename) {
      throw new BadRequestException('Filename is required');
    }

    const key = this.generateStorageKey('audio', filename);
    const url = this.buildObjectUrl(key);
    const cdnUrl = this.buildCdnUrl(key) || url;
    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

    if (this.provider === 'mock') {
      return {
        uploadUrl: url,
        key,
        url,
        cdnUrl,
        expiresAt,
      };
    }

    const uploadUrl = await getAwsSignedUrl(
      this.getS3Client(),
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType || 'application/octet-stream',
      }),
      { expiresIn },
    );

    return {
      uploadUrl,
      key,
      url,
      cdnUrl,
      expiresAt,
    };
  }

  async getFileBuffer(
    key?: string,
    url?: string,
  ): Promise<{ buffer: Buffer; contentType: string } | null> {
    const resolvedKey = key || this.extractStorageKey(url);

    if (!resolvedKey) {
      return null;
    }

    if (this.provider === 'mock') {
      return null;
    }

    try {
      const result = await this.getS3Client().send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: resolvedKey,
        }),
      );

      const body = result.Body;
      if (!body) {
        return null;
      }

      const buffer = Buffer.from(await body.transformToByteArray());
      const contentType = result.ContentType || 'application/octet-stream';

      return { buffer, contentType };
    } catch (error) {
      this.logger.warn(`Failed to get file buffer for key ${resolvedKey}: ${error}`);
      return null;
    }
  }

  async deleteFile(key: string): Promise<void> {
    if (!key) {
      return;
    }

    if (this.provider === 'mock') {
      this.logger.log(`Deleting file from mock storage: ${key}`);
      return;
    }

    await this.getS3Client().send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  calculateHash(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }

  private getS3Client(): S3Client {
    if (!this.s3Client) {
      throw new InternalServerErrorException('S3 client is not initialized');
    }

    this.ensureS3Configured();
    return this.s3Client;
  }

  private ensureS3Configured(): void {
    if (!this.bucket) {
      throw new InternalServerErrorException('AWS S3 bucket is not configured');
    }

    if (!this.region) {
      throw new InternalServerErrorException('AWS S3 region is not configured');
    }
  }

  private resolveProvider(): StorageProvider {
    const configured = this.configService
      .get<string>('STORAGE_PROVIDER', 's3')
      .toLowerCase();

    if (configured === 'mock') {
      return 'mock';
    }

    return 's3';
  }

  private readConfig(
    primaryKey: string,
    legacyKey?: string,
    defaultValue: string = '',
  ): string {
    const primaryValue = this.configService.get<string>(primaryKey);
    if (primaryValue !== undefined && primaryValue !== null && primaryValue !== '') {
      return primaryValue;
    }

    if (legacyKey) {
      const legacyValue = this.configService.get<string>(legacyKey);
      if (legacyValue !== undefined && legacyValue !== null && legacyValue !== '') {
        return legacyValue;
      }
    }

    return defaultValue;
  }

  private parseBoolean(value: string, fallback: boolean): boolean {
    if (!value) {
      return fallback;
    }

    return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
  }

  private buildObjectUrl(key: string): string {
    if (this.publicBaseUrl) {
      return this.joinUrl(this.publicBaseUrl, key);
    }

    if (this.endpoint) {
      const endpoint = new URL(this.endpoint);
      const basePath = endpoint.pathname.replace(/\/+$/, '');

      if (this.forcePathStyle) {
        const path = `${basePath}/${this.bucket}/${key}`.replace(/\/{2,}/g, '/');
        return `${endpoint.origin}${path.startsWith('/') ? path : `/${path}`}`;
      }

      const path = `${basePath}/${key}`.replace(/\/{2,}/g, '/');
      return `${endpoint.protocol}//${this.bucket}.${endpoint.host}${
        path.startsWith('/') ? path : `/${path}`
      }`;
    }

    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  private buildCdnUrl(key: string): string {
    if (!this.cdnUrl) {
      return '';
    }

    return this.joinUrl(this.cdnUrl, key);
  }

  private joinUrl(baseUrl: string, key: string): string {
    const normalizedBase = baseUrl.replace(/\/+$/, '');
    const normalizedKey = key.replace(/^\/+/, '');
    return `${normalizedBase}/${normalizedKey}`;
  }

  private buildDownloadFilename(filename: string): string {
    const normalized = filename
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    return normalized || 'moodity-music.mp3';
  }

  private buildContentDisposition(filename: string): string {
    const asciiFallback = filename.replace(/[^\x20-\x7E]/g, '_');
    const encoded = encodeURIComponent(filename);
    return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
  }

  private generateStorageKey(prefix: string, originalFilename: string): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const uuid = crypto.randomUUID();
    const ext = originalFilename.split('.').pop() || 'mp3';

    return `${prefix}/${year}/${month}/${day}/${uuid}.${ext}`;
  }

  private extractStorageKey(
    sourceUrl?: string | null,
  ): string | null {
    if (!sourceUrl) {
      return null;
    }

    try {
      const parsed = new URL(sourceUrl);
      const rawPath = decodeURIComponent(parsed.pathname || '').replace(/^\/+/, '');

      if (!rawPath) {
        return null;
      }

      const rawSegments = rawPath.split('/').filter(Boolean);
      if (!rawSegments.length) {
        return null;
      }

      if (this.publicBaseUrl) {
        const normalizedPublicBase = this.publicBaseUrl.replace(/\/+$/, '');
        if (sourceUrl.startsWith(normalizedPublicBase)) {
          const path = sourceUrl
            .slice(normalizedPublicBase.length)
            .replace(/^\/+/, '');
          return path || null;
        }
      }

      if (this.cdnUrl) {
        const normalizedCdnUrl = this.cdnUrl.replace(/\/+$/, '');
        if (sourceUrl.startsWith(normalizedCdnUrl)) {
          const path = sourceUrl
            .slice(normalizedCdnUrl.length)
            .replace(/^\/+/, '');
          return path || null;
        }
      }

      const awsHostPattern = new RegExp(`^([^.]+)\\.s3([.-][^.]*)?\\.amazonaws\\.com$`, 'i');
      const awsMatch = parsed.hostname.match(awsHostPattern);

      if (awsMatch) {
        const hostBucket = awsMatch[1];
        if (hostBucket === this.bucket) {
          return rawPath;
        }

        if (rawSegments[0] === this.bucket) {
          return rawSegments.slice(1).join('/');
        }
      }

      if (this.endpoint) {
        const endpoint = new URL(this.endpoint);
        const endpointHost = endpoint.host;
        if (parsed.host === endpointHost || parsed.host === `${this.bucket}.${endpointHost}`) {
          const endpointPath = endpoint.pathname.replace(/^\/+|\/+$/g, '');
          const endpointSegments = endpointPath
            ? endpointPath.split('/').filter(Boolean)
            : [];
          const normalizedSegments = [
            ...endpointSegments,
            ...rawSegments,
          ];

          if (normalizedSegments[0] === this.bucket) {
            return normalizedSegments.slice(1).join('/');
          }

          return this.bucket === rawSegments[0]
            ? rawSegments.slice(1).join('/')
            : rawSegments.join('/');
        }

        if (parsed.host === `${this.bucket}.${endpointHost}` && rawSegments[0] === this.bucket) {
          return rawSegments.slice(1).join('/');
        }
      }

      if (parsed.host.includes('amazonaws.com') && rawSegments[0] === this.bucket) {
        return rawSegments.slice(1).join('/');
      }

      return null;
    } catch {
      return null;
    }
  }
}
