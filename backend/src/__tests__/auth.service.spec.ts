import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { AuthService } from '../modules/auth/auth.service';
import { CreditsService } from '../modules/credits/credits.service';
import { User, UserRole } from '../modules/user/entities/user.entity';
import { RefreshToken } from '../modules/user/entities/refresh-token.entity';
import { createTestUser, createMockRepository } from './helpers/test-db';

describe('AuthService', () => {
  let authService: AuthService;
  let userRepository: any;
  let refreshTokenRepository: any;
  let userStore: Map<string, User>;
  let refreshTokenStore: Map<string, RefreshToken>;

  beforeEach(async () => {
    // Reset stores for each test
    userStore = new Map();
    refreshTokenStore = new Map();

    // Create mock repositories
    userRepository = createMockRepository<User>(userStore);
    refreshTokenRepository = createMockRepository<RefreshToken>(refreshTokenStore);

    // Override findOne to handle email lookup
    userRepository.findOne.mockImplementation(async (options: any) => {
      const where = options?.where || {};
      if (where.email) {
        for (const [, user] of userStore) {
          if (user.email === where.email) return user;
        }
      }
      if (where.id) {
        const user = userStore.get(where.id);
        if (user) {
          // If select is specified, return only selected fields
          if (options.select) {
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
    const mockCreditsService = {
      initializeCredits: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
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
          useValue: mockCreditsService,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  describe('register', () => {
    it('should register a new user successfully', async () => {
      const result = await authService.register('Test User', 'newuser@example.com', 'Password123!');

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('user');
      expect(result.user.email).toBe('newuser@example.com');
      expect(result.user.name).toBe('Test User');
    });

    it('should throw ConflictException if email already exists', async () => {
      // Pre-populate user store
      const existingUser = createTestUser({ email: 'existing@example.com' });
      userStore.set(existingUser.id, existingUser);

      await expect(
        authService.register('Another User', 'existing@example.com', 'Password123!')
      ).rejects.toThrow('该邮箱已被注册');
    });

    it('should hash the password', async () => {
      await authService.register('Hash Test', 'hashtest@example.com', 'Password123!');

      let savedUser: User | undefined;
      for (const [, user] of userStore) {
        if (user.email === 'hashtest@example.com') {
          savedUser = user;
          break;
        }
      }

      expect(savedUser).toBeDefined();
      expect(savedUser!.passwordHash).not.toBe('Password123!');
      expect(await bcrypt.compare('Password123!', savedUser!.passwordHash)).toBe(true);
    });
  });

  describe('login', () => {
    it('should login successfully with correct credentials', async () => {
      const password = 'LoginTest123!';
      // Register first
      await authService.register('Login User', 'logintest@example.com', password);

      const result = await authService.login('logintest@example.com', password);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe('logintest@example.com');
    });

    it('should throw UnauthorizedException for non-existent email', async () => {
      await expect(
        authService.login('nonexistent@example.com', 'Password123!')
      ).rejects.toThrow('邮箱或密码错误');
    });

    it('should throw UnauthorizedException for wrong password', async () => {
      await authService.register('Wrong Password', 'wrongpass@example.com', 'Correct123!');

      await expect(
        authService.login('wrongpass@example.com', 'WrongPassword!')
      ).rejects.toThrow('邮箱或密码错误');
    });
  });

  describe('validateUser', () => {
    it('should return user for valid payload', async () => {
      // First register a user
      await authService.register('Validate User', 'validate@example.com', 'Password123!');

      // Find the user in the store to get the actual ID
      let registeredUser: User | undefined;
      for (const [, user] of userStore) {
        if (user.email === 'validate@example.com') {
          registeredUser = user;
          break;
        }
      }

      expect(registeredUser).toBeDefined();
      expect(registeredUser!.id).toBeDefined();

      const user = await authService.validateUser({
        sub: registeredUser!.id,
        email: 'validate@example.com',
        role: UserRole.USER,
      });

      expect(user).not.toBeNull();
      expect(user?.email).toBe('validate@example.com');
    });

    it('should return null for invalid user id', async () => {
      const user = await authService.validateUser({
        sub: 'non-existent-id',
        email: 'test@example.com',
        role: UserRole.USER,
      });

      expect(user).toBeNull();
    });
  });
});
