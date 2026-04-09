import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { MusicGenerationJob, GenerationJobStatus } from '../music/entities/music-generation-job.entity';

export interface CostStats {
  totalCost: number;
  totalJobs: number;
  successJobs: number;
  failedJobs: number;
  averageCost: number;
  totalDurationMs: number;
  averageDurationMs: number;
}

export interface DailyCostStats extends CostStats {
  date: string;
}

export interface ProviderCostStats extends CostStats {
  provider: string;
}

export interface CostStatsQuery {
  startDate?: Date;
  endDate?: Date;
  groupBy?: 'day' | 'week' | 'month' | 'provider';
}

@Injectable()
export class CostStatsService {
  private static readonly FIXED_PROVIDER_COST_USD: Record<string, number> = {
    minimax: 0.03,
    acestep: 0.01,
  };

  constructor(
    @InjectRepository(MusicGenerationJob)
    private readonly jobRepository: Repository<MusicGenerationJob>,
  ) {}

  async getOverallStats(query: CostStatsQuery = {}): Promise<CostStats> {
    const { startDate, endDate } = this.getDateRange(query);

    const qb = this.jobRepository.createQueryBuilder('job');

    if (startDate && endDate) {
      qb.where('job.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      });
    }

    const jobs = await qb.getMany();

    const successJobs = jobs.filter(j => j.status === GenerationJobStatus.SUCCEEDED);
    const failedJobs = jobs.filter(j => j.status === GenerationJobStatus.FAILED);
    const totalCost = successJobs.reduce((sum, j) => sum + this.getEffectiveJobCost(j), 0);
    const totalDurationMs = successJobs.reduce((sum, j) => sum + (j.durationMs || 0), 0);

    return {
      totalCost: Math.round(totalCost * 100) / 100,
      totalJobs: jobs.length,
      successJobs: successJobs.length,
      failedJobs: failedJobs.length,
      averageCost: successJobs.length > 0
        ? Math.round((totalCost / successJobs.length) * 100) / 100
        : 0,
      totalDurationMs,
      averageDurationMs: successJobs.length > 0
        ? Math.round(totalDurationMs / successJobs.length)
        : 0,
    };
  }

  async getDailyStats(query: CostStatsQuery = {}): Promise<DailyCostStats[]> {
    const { startDate, endDate } = this.getDateRange(query);

    const qb = this.jobRepository
      .createQueryBuilder('job')
      .select("DATE(job.createdAt)", "date")
      .addSelect("COUNT(*)", "totalJobs")
      .addSelect("SUM(CASE WHEN job.status = 'succeeded' THEN 1 ELSE 0 END)", "successJobs")
      .addSelect("SUM(CASE WHEN job.status = 'failed' THEN 1 ELSE 0 END)", "failedJobs")
      .addSelect("SUM(CASE WHEN job.status = 'succeeded' THEN job.durationMs ELSE 0 END)", "totalDurationMs")
      .groupBy("DATE(job.createdAt)")
      .orderBy("DATE(job.createdAt)", "DESC");

    if (startDate && endDate) {
      qb.where('job.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      });
    }

    const rawResults = await qb.getRawMany();
    const jobs = await this.jobRepository.find({
      where: startDate && endDate ? { createdAt: Between(startDate, endDate) } : undefined,
      select: ['provider', 'status', 'createdAt', 'cost'],
    });
    const totalCostByDate = jobs.reduce<Record<string, number>>((acc, job) => {
      if (job.status !== GenerationJobStatus.SUCCEEDED) {
        return acc;
      }

      const date = job.createdAt.toISOString().slice(0, 10);
      acc[date] = (acc[date] || 0) + this.getEffectiveJobCost(job);
      return acc;
    }, {});

    return rawResults.map(row => {
      const totalJobs = parseInt(row.totalJobs) || 0;
      const successJobs = parseInt(row.successJobs) || 0;
      const totalCost = totalCostByDate[row.date] || 0;
      const totalDurationMs = parseInt(row.totalDurationMs) || 0;

      return {
        date: row.date,
        totalCost: Math.round(totalCost * 100) / 100,
        totalJobs,
        successJobs,
        failedJobs: parseInt(row.failedJobs) || 0,
        averageCost: successJobs > 0 ? Math.round((totalCost / successJobs) * 100) / 100 : 0,
        totalDurationMs,
        averageDurationMs: successJobs > 0 ? Math.round(totalDurationMs / successJobs) : 0,
      };
    });
  }

  async getProviderStats(query: CostStatsQuery = {}): Promise<ProviderCostStats[]> {
    const { startDate, endDate } = this.getDateRange(query);

    const qb = this.jobRepository
      .createQueryBuilder('job')
      .select("job.provider", "provider")
      .addSelect("COUNT(*)", "totalJobs")
      .addSelect("SUM(CASE WHEN job.status = 'succeeded' THEN 1 ELSE 0 END)", "successJobs")
      .addSelect("SUM(CASE WHEN job.status = 'failed' THEN 1 ELSE 0 END)", "failedJobs")
      .addSelect("SUM(CASE WHEN job.status = 'succeeded' THEN job.durationMs ELSE 0 END)", "totalDurationMs")
      .where("job.provider IS NOT NULL")
      .groupBy("job.provider")
      .orderBy("job.provider", "ASC");

    if (startDate && endDate) {
      qb.andWhere('job.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      });
    }

    const rawResults = await qb.getRawMany();
    const jobs = await this.jobRepository.find({
      where: startDate && endDate ? { createdAt: Between(startDate, endDate) } : undefined,
      select: ['provider', 'status', 'cost', 'durationMs'],
    });
    const totalCostByProvider = jobs.reduce<Record<string, number>>((acc, job) => {
      if (job.status !== GenerationJobStatus.SUCCEEDED) {
        return acc;
      }

      const provider = job.provider || 'unknown';
      acc[provider] = (acc[provider] || 0) + this.getEffectiveJobCost(job);
      return acc;
    }, {});

    return rawResults.map(row => {
      const totalJobs = parseInt(row.totalJobs) || 0;
      const successJobs = parseInt(row.successJobs) || 0;
      const provider = row.provider || 'unknown';
      const totalCost = totalCostByProvider[provider] || 0;
      const totalDurationMs = parseInt(row.totalDurationMs) || 0;

      return {
        provider,
        totalCost: Math.round(totalCost * 100) / 100,
        totalJobs,
        successJobs,
        failedJobs: parseInt(row.failedJobs) || 0,
        averageCost: successJobs > 0 ? Math.round((totalCost / successJobs) * 100) / 100 : 0,
        totalDurationMs,
        averageDurationMs: successJobs > 0 ? Math.round(totalDurationMs / successJobs) : 0,
      };
    }).sort((a, b) => b.totalCost - a.totalCost);
  }

  async getUserStats(userId: string, query: CostStatsQuery = {}): Promise<CostStats> {
    const { startDate, endDate } = this.getDateRange(query);

    const qb = this.jobRepository.createQueryBuilder('job')
      .where('job.userId = :userId', { userId });

    if (startDate && endDate) {
      qb.andWhere('job.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      });
    }

    const jobs = await qb.getMany();

    const successJobs = jobs.filter(j => j.status === GenerationJobStatus.SUCCEEDED);
    const failedJobs = jobs.filter(j => j.status === GenerationJobStatus.FAILED);
    const totalCost = successJobs.reduce((sum, j) => sum + this.getEffectiveJobCost(j), 0);
    const totalDurationMs = successJobs.reduce((sum, j) => sum + (j.durationMs || 0), 0);

    return {
      totalCost: Math.round(totalCost * 100) / 100,
      totalJobs: jobs.length,
      successJobs: successJobs.length,
      failedJobs: failedJobs.length,
      averageCost: successJobs.length > 0
        ? Math.round((totalCost / successJobs.length) * 100) / 100
        : 0,
      totalDurationMs,
      averageDurationMs: successJobs.length > 0
        ? Math.round(totalDurationMs / successJobs.length)
        : 0,
    };
  }

  async getRecentJobs(limit: number = 10): Promise<(MusicGenerationJob & { effectiveCost: number })[]> {
    const jobs = await this.jobRepository.find({
      order: { createdAt: 'DESC' },
      take: limit,
      relations: ['user'],
    });

    return jobs.map((job) => ({
      ...job,
      effectiveCost: this.getEffectiveJobCost(job),
    }));
  }

  private getDateRange(query: CostStatsQuery): { startDate?: Date; endDate?: Date } {
    let { startDate, endDate } = query;

    if (!startDate && !endDate) {
      // Default to last 30 days
      endDate = new Date();
      startDate = new Date();
      startDate.setDate(startDate.getDate() - 30);
    }

    return { startDate, endDate };
  }

  private getEffectiveJobCost(
    job: Pick<MusicGenerationJob, 'provider' | 'cost'>,
  ): number {
    const provider = (job.provider || '').toLowerCase();
    const fixedCost = CostStatsService.FIXED_PROVIDER_COST_USD[provider];

    if (fixedCost !== undefined) {
      return fixedCost;
    }

    return Number(job.cost) || 0;
  }
}
