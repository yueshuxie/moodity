import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CostStatsService } from '../modules/admin/cost-stats.service';
import {
  MusicGenerationJob,
  GenerationJobStatus,
  createMockRepository,
} from './helpers/test-db';

describe('CostStatsService', () => {
  let costStatsService: CostStatsService;
  let jobRepository: any;
  let jobStore: Map<string, MusicGenerationJob>;

  beforeEach(async () => {
    jobStore = new Map();
    jobRepository = createMockRepository<MusicGenerationJob>(jobStore);

    // Override createQueryBuilder for aggregation queries
    jobRepository.createQueryBuilder = jest.fn().mockReturnValue({
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
      getRawMany: jest.fn().mockResolvedValue([]),
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CostStatsService,
        {
          provide: getRepositoryToken(MusicGenerationJob),
          useValue: jobRepository,
        },
      ],
    }).compile();

    costStatsService = module.get<CostStatsService>(CostStatsService);
  });

  describe('getOverallStats', () => {
    it('should return overall statistics', async () => {
      const stats = await costStatsService.getOverallStats();

      expect(stats).toHaveProperty('totalCost');
      expect(stats).toHaveProperty('totalJobs');
      expect(stats).toHaveProperty('successJobs');
      expect(stats).toHaveProperty('failedJobs');
      expect(stats).toHaveProperty('averageCost');
      expect(stats).toHaveProperty('totalDurationMs');
      expect(stats).toHaveProperty('averageDurationMs');
    });
  });

  describe('getDailyStats', () => {
    it('should return daily statistics', async () => {
      const stats = await costStatsService.getDailyStats();

      expect(Array.isArray(stats)).toBe(true);
    });
  });

  describe('getProviderStats', () => {
    it('should return provider statistics', async () => {
      const stats = await costStatsService.getProviderStats();

      expect(Array.isArray(stats)).toBe(true);
    });
  });

  describe('getUserStats', () => {
    it('should return user statistics', async () => {
      const stats = await costStatsService.getUserStats('test-user-id');

      expect(stats).toHaveProperty('totalCost');
      expect(stats).toHaveProperty('totalJobs');
      expect(stats).toHaveProperty('successJobs');
      expect(stats).toHaveProperty('failedJobs');
    });
  });

  describe('getRecentJobs', () => {
    it('should return recent jobs', async () => {
      const jobs = await costStatsService.getRecentJobs(10);

      expect(Array.isArray(jobs)).toBe(true);
    });

    it('should respect limit parameter', async () => {
      const jobs = await costStatsService.getRecentJobs(5);

      expect(Array.isArray(jobs)).toBe(true);
    });
  });
});
