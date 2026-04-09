import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { AuthController } from '../modules/auth/auth.controller';
import { AuthService } from '../modules/auth/auth.service';
import { EmailVerificationService } from '../modules/auth/email-verification.service';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { RedisService } from '../providers/redis.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { CreditsService } from '../modules/credits/credits.service';
import { User, UserRole } from '../modules/user/entities/user.entity';
import { RefreshToken } from '../modules/user/entities/refresh-token.entity';
import { createMockRepository, createTestUser } from './helpers/test-db';

describe('Auth API (Integration)', () => {
  let app: INestApplication;
  let userStore: Map<string, User>;
  let refreshTokenStore: Map<string, RefreshToken>;

  beforeAll(async () => {
    userStore = new Map();
    refreshTokenStore = new Map();

    const userRepository = createMockRepository<User>(userStore);
    const refreshTokenRepository = createMockRepository<RefreshToken>(refreshTokenStore);

    // Override findOne to handle email and select options
    userRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      for (const [, user] of userStore) {
        let matches = true;
        for (const key in where) {
          if (user[key as keyof User] !== where[key]) {
            matches = false;
            break;
          }
        }
        if (matches) {
          if (options?.select) {
            const selected: any = {};
            for (const field of options.select) {
              if (field in user) {
                selected[field] = user[field as keyof User];
              }
            }
            return selected as User;
          }
          return user;
        }
      }
      return null;
    });

    const manager = {
      create: jest.fn((entity: any, dto: any) => ({
        ...(entity === User ? createTestUser(dto) : dto),
      })),
      save: jest.fn(async (entity: any) => {
        if ('email' in entity) {
          userStore.set(entity.id, entity);
        }
        if ('tokenHash' in entity) {
          refreshTokenStore.set(entity.id ?? entity.tokenHash, entity);
        }
        return entity;
      }),
      getRepository: jest.fn((entity: any) => {
        if (entity === RefreshToken) {
          return refreshTokenRepository;
        }
        if (entity === User) {
          return userRepository;
        }
        return createMockRepository(new Map());
      }),
    };
    const queryRunner = {
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockResolvedValue(undefined),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
      manager,
    };
    const mockDataSource = {
      createQueryRunner: jest.fn().mockReturnValue(queryRunner),
    };
    const emailVerificationService = {
      sendVerificationCode: jest.fn().mockResolvedValue({
        success: true,
        code: '123456',
        message: '验证码已生成（开发模式）',
      }),
      verifyCode: jest.fn().mockResolvedValue({
        valid: true,
        message: '验证成功',
      }),
    };
    const creditsService = {
      initializeCredits: jest.fn().mockResolvedValue(undefined),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useValue: userRepository,
        },
        {
          provide: getRepositoryToken(RefreshToken),
          useValue: refreshTokenRepository,
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn().mockReturnValue('mock-access-token'),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockImplementation((key: string, defaultValue?: any) => {
              const config: Record<string, any> = {
                'JWT_SECRET': 'test-jwt-secret-key-at-least-32-chars',
                'JWT_EXPIRES_IN': '7d',
                'JWT_REFRESH_EXPIRES_IN': '30d',
              };
              return config[key] ?? defaultValue;
            }),
          },
        },
        {
          provide: DataSource,
          useValue: mockDataSource,
        },
        {
          provide: CreditsService,
          useValue: creditsService,
        },
        {
          provide: EmailVerificationService,
          useValue: emailVerificationService,
        },
        {
          provide: RateLimitGuard,
          useValue: { canActivate: jest.fn().mockResolvedValue(true) },
        },
        {
          provide: RedisService,
          useValue: { checkRateLimit: jest.fn().mockResolvedValue({ allowed: true, resetAt: Date.now() + 60000 }) },
        },
        Reflector,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      })
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/register', () => {
    it('should register a new user successfully', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'Test User',
          email: 'test-register@example.com',
          password: 'Password123!',
          verificationCode: '123456',
        });

      // Check response
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('accessToken');
      expect(response.body).toHaveProperty('refreshToken');
      expect(response.body.user.email).toBe('test-register@example.com');
    });

    it('should reject duplicate email', async () => {
      // First registration
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'First User',
          email: 'duplicate-test@example.com',
          password: 'Password123!',
          verificationCode: '123456',
        });

      // Second registration with same email
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'Second User',
          email: 'duplicate-test@example.com',
          password: 'Password123!',
          verificationCode: '123456',
        });

      expect(response.status).toBe(409);
    });

    it('should reject invalid email format', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'Test User',
          email: 'invalid-email-format',
          password: 'Password123!',
          verificationCode: '123456',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /auth/login', () => {
    it('should login successfully with correct credentials', async () => {
      // Register first
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'Login Test User',
          email: 'login-test@example.com',
          password: 'Password123!',
          verificationCode: '123456',
        });

      // Then login
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'login-test@example.com',
          password: 'Password123!',
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('accessToken');
    });

    it('should reject wrong password', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          name: 'Wrong Pass User',
          email: 'wrongpass-test@example.com',
          password: 'CorrectPassword123!',
          verificationCode: '123456',
        });

      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'wrongpass-test@example.com',
          password: 'WrongPassword!',
        });

      expect(response.status).toBe(401);
    });
  });
});
