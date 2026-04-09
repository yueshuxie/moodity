import { InjectQueue, Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import {
  CopyrightClaimJob,
  CopyrightClaimStatus,
  CopyrightRelayProvider,
} from '../../modules/copyright/entities/copyright-claim-job.entity';
import { OtslessClientService } from '../../modules/copyright/otsless-client.service';
import { RMCClientService } from '../../modules/copyright/rmc-client.service';
import { CreditsService } from '../../modules/credits/credits.service';
import { Music } from '../../modules/music/entities/music.entity';

export interface CopyrightClaimJobData {
  jobId: string;
  operation?: 'claim' | 'publish';
}

@Processor('copyright-claim', {
  concurrency: 3,
  limiter: {
    max: 5,
    duration: 60000,
  },
})
export class CopyrightClaimProcessor extends WorkerHost {
  private readonly logger = new Logger(CopyrightClaimProcessor.name);

  constructor(
    @InjectRepository(CopyrightClaimJob)
    private readonly jobRepository: Repository<CopyrightClaimJob>,
    @InjectQueue('copyright-anchor')
    private readonly copyrightAnchorQueue: Queue<{ jobId: string }>,
    private readonly otslessClientService: OtslessClientService,
    private readonly rmcClient: RMCClientService,
    private readonly creditsService: CreditsService,
  ) {
    super();
  }

  async process(job: Job<CopyrightClaimJobData>): Promise<any> {
    const { jobId, operation = 'claim' } = job.data;

    this.logger.log(`Processing copyright ${operation} job: ${jobId}`);

    const claimJob = await this.jobRepository.findOne({
      where: { id: jobId },
    });

    if (!claimJob) {
      throw new Error(`Copyright claim job not found: ${jobId}`);
    }

    try {
      if (operation === 'claim' && claimJob.status === CopyrightClaimStatus.CLAIM_REQUESTED) {
        claimJob.status = CopyrightClaimStatus.PROCESSING;
        await this.jobRepository.save(claimJob);
      }

      const startTime = Date.now();
      const timeout = 5 * 60 * 1000; // 5 分钟超时

      while (Date.now() - startTime < timeout) {
        if (
          operation === 'claim' &&
          claimJob.relayProvider === CopyrightRelayProvider.OTSLESS
        ) {
          const failed = await this.syncOtslessClaimRelayJob(claimJob);

          if (failed) {
            throw new Error(claimJob.errorMessage || 'OTSLess relay job failed');
          }

          if (
            claimJob.relayStatus === 'confirmed' &&
            claimJob.status !== CopyrightClaimStatus.CLAIMED &&
            claimJob.status !== CopyrightClaimStatus.ANCHORED
          ) {
            claimJob.status = CopyrightClaimStatus.CLAIMED;
            claimJob.claimTimestamp = claimJob.claimTimestamp || new Date();
            claimJob.completedAt = new Date();
            (claimJob as any).errorMessage = null;

            const record = await this.rmcClient.getContractRecord(claimJob.ruid);
            if (record) {
              claimJob.claimBlockNumber = record.submitBlock;
            }

            await this.jobRepository.save(claimJob);
            await this.grantCopyrightReward(claimJob);
            await this.enqueueAnchorJob(claimJob.id);

            this.logger.log(`Copyright claim confirmed by relay: ${claimJob.ruid}`);

            return {
              success: true,
              ruid: claimJob.ruid,
              txHash: claimJob.claimTxHash,
            };
          }
        }

        if (
          operation === 'publish' &&
          claimJob.publishRelayProvider === CopyrightRelayProvider.OTSLESS &&
          claimJob.publishRelayJobId
        ) {
          const failed = await this.syncOtslessPublishRelayJob(claimJob);

          if (failed) {
            throw new Error(
              claimJob.publishRelayErrorMessage || 'OTSLess publish relay job failed',
            );
          }
        }

        // 查询链上状态
        const record = await this.rmcClient.getContractRecord(claimJob.ruid);

        if (record) {
          if (operation === 'claim') {
            if (
              claimJob.status !== CopyrightClaimStatus.CLAIMED &&
              claimJob.status !== CopyrightClaimStatus.ANCHORED
            ) {
              claimJob.status = CopyrightClaimStatus.CLAIMED;
              claimJob.claimBlockNumber = record.submitBlock;
              claimJob.claimTimestamp = new Date();
              claimJob.completedAt = new Date();
              await this.jobRepository.save(claimJob);
              await this.grantCopyrightReward(claimJob);
              await this.enqueueAnchorJob(claimJob.id);
            }

            if (claimJob.status === CopyrightClaimStatus.CLAIMED) {
              await this.grantCopyrightReward(claimJob);
              await this.enqueueAnchorJob(claimJob.id);
            }

            this.logger.log(`Copyright claim confirmed on chain: ${claimJob.ruid}`);

            return {
              success: true,
              ruid: claimJob.ruid,
              claimBlock: record.submitBlock,
            };
          }

          if (operation === 'publish' && record.published) {
            claimJob.publishedAt = new Date();
            claimJob.publishRelayStatus = 'confirmed';
            claimJob.publishRelayLastSyncedAt = new Date();
            await this.jobRepository.save(claimJob);

            this.logger.log(`Copyright publish confirmed on chain: ${claimJob.ruid}`);

            return {
              success: true,
              ruid: claimJob.ruid,
              publishedAt: claimJob.publishedAt.toISOString(),
            };
          }
        }

        // 等待 5 秒后重试
        await this.sleep(5000);
      }

      throw new Error(
        operation === 'publish'
          ? 'Timeout waiting for publish confirmation'
          : 'Timeout waiting for on-chain confirmation',
      );
    } catch (error) {
      this.logger.error(`Copyright ${operation} job failed: ${jobId}`, error);

      if (operation === 'claim') {
        claimJob.status = CopyrightClaimStatus.FAILED;
        claimJob.errorMessage = error.message;
        await this.jobRepository.save(claimJob);
      } else {
        claimJob.publishRelayErrorMessage = error.message;
        claimJob.publishRelayLastSyncedAt = new Date();
        await this.jobRepository.save(claimJob);
      }

      throw error;
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<CopyrightClaimJobData>, error: Error) {
    this.logger.error(`Copyright job ${job.id} failed: ${error.message}`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async syncOtslessClaimRelayJob(claimJob: CopyrightClaimJob): Promise<boolean> {
    if (!claimJob.relayJobId) {
      throw new Error('Missing otsless relay job id');
    }

    const relayJob = await this.otslessClientService.getRelayJob(claimJob.relayJobId);

    claimJob.relayStatus = relayJob.status;
    claimJob.relayLastSyncedAt = new Date();

    if (relayJob.txHash) {
      claimJob.claimTxHash = relayJob.txHash;
    }

    if (relayJob.errorCode) {
      claimJob.relayErrorCode = relayJob.errorCode;
    }

    if (relayJob.errorMessage) {
      claimJob.relayErrorMessage = relayJob.errorMessage;
    }

    if (relayJob.status === 'failed' || relayJob.status === 'canceled') {
      claimJob.status = CopyrightClaimStatus.FAILED;
      claimJob.errorMessage =
        relayJob.errorMessage || `OTSLess relay job ${relayJob.status}`;
      claimJob.completedAt = new Date();
    }

    await this.jobRepository.save(claimJob);
    return claimJob.status === CopyrightClaimStatus.FAILED;
  }

  private async syncOtslessPublishRelayJob(claimJob: CopyrightClaimJob): Promise<boolean> {
    if (!claimJob.publishRelayJobId) {
      throw new Error('Missing otsless publish relay job id');
    }

    const relayJob = await this.otslessClientService.getRelayJob(claimJob.publishRelayJobId);

    claimJob.publishRelayStatus = relayJob.status;
    claimJob.publishRelayLastSyncedAt = new Date();

    if (relayJob.txHash) {
      claimJob.publishTxHash = relayJob.txHash;
    }

    if (relayJob.errorCode) {
      claimJob.publishRelayErrorCode = relayJob.errorCode;
    }

    if (relayJob.errorMessage) {
      claimJob.publishRelayErrorMessage = relayJob.errorMessage;
    }

    await this.jobRepository.save(claimJob);
    return relayJob.status === 'failed' || relayJob.status === 'canceled';
  }

  private async enqueueAnchorJob(jobId: string): Promise<void> {
    try {
      await this.copyrightAnchorQueue.add(
        'anchor',
        { jobId },
        {
          jobId: `anchor-${jobId}`,
          attempts: 10,
          backoff: {
            type: 'exponential',
            delay: 60_000,
          },
        },
      );
    } catch (error) {
      if (String(error?.message || '').includes('Job is already waiting')) {
        return;
      }

      this.logger.warn(`Failed to enqueue copyright anchor job ${jobId}: ${error.message}`);
    }
  }

  private async grantCopyrightReward(claimJob: CopyrightClaimJob): Promise<void> {
    try {
      await this.creditsService.rewardCopyrightRegistration(claimJob.userId, {
        musicId: claimJob.musicId,
        ruid: claimJob.ruid,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to reward copyright registration for user ${claimJob.userId}: ${error.message}`,
      );
    }
  }
}

/**
 * OTS 锚定任务处理器
 */
@Processor('copyright-anchor', {
  concurrency: 2,
  limiter: {
    max: 1,
    duration: 60000,
  },
})
export class CopyrightAnchorProcessor extends WorkerHost {
  private readonly logger = new Logger(CopyrightAnchorProcessor.name);

  constructor(
    @InjectRepository(CopyrightClaimJob)
    private readonly jobRepository: Repository<CopyrightClaimJob>,
    @InjectRepository(Music)
    private readonly musicRepository: Repository<Music>,
    private readonly rmcClient: RMCClientService,
  ) {
    super();
  }

  async process(job: Job<{ jobId: string }>): Promise<any> {
    const { jobId } = job.data;

    this.logger.log(`Processing OTS anchor job: ${jobId}`);

    const claimJob = await this.jobRepository.findOne({
      where: { id: jobId },
    });

    if (!claimJob) {
      throw new Error(`Copyright claim job not found: ${jobId}`);
    }

    try {
      // 轮询 OTS 证明状态
      const startTime = Date.now();
      const timeout = 2 * 60 * 60 * 1000; // 2 小时超时

      while (Date.now() - startTime < timeout) {
        const proof = await this.rmcClient.getProof(claimJob.ruid);

        if (proof && proof.verified) {
          // OTS 锚定完成
          claimJob.status = CopyrightClaimStatus.ANCHORED;
          if (proof.batchId !== undefined && proof.batchId !== null) {
            claimJob.batchId = proof.batchId.toString();
          }
          claimJob.merkleProof = proof.merkleProof as any;

          if (proof.otsProof) {
            claimJob.btcTxHash = proof.otsProof.btcTxId;
            claimJob.btcBlockHash = proof.otsProof.btcBlockHash;
            claimJob.btcTimestamp = proof.otsProof.btcBlockTime;
            claimJob.otsProof = proof.otsProof.proof;
          }

          // 生成证书 ID
          claimJob.certificateId = this.generateCertificateId(claimJob.ruid);
          claimJob.completedAt = new Date();

          await this.jobRepository.save(claimJob);
          await this.musicRepository.update(
            { id: claimJob.musicId },
            {
              isCertified: true,
              certificateId: claimJob.certificateId,
            },
          );

          this.logger.log(`Copyright anchor completed: ${claimJob.ruid}`);

          return {
            success: true,
            certificateId: claimJob.certificateId,
          };
        }

        // 等待 5 分钟后重试
        await this.sleep(5 * 60 * 1000);
      }

      throw new Error('Timeout waiting for OTS anchor');
    } catch (error) {
      this.logger.error(`Copyright anchor job failed: ${jobId}`, error);
      throw error;
    }
  }

  private generateCertificateId(ruid: string): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const hash = ruid.slice(2, 10).toUpperCase();
    return `EM-${timestamp}-${hash}`;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
