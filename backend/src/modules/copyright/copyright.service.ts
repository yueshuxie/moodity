import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Repository, DataSource } from 'typeorm';
import * as crypto from 'crypto';
import { Queue } from 'bullmq';
import { keccak_256 } from '@noble/hashes/sha3';
import { getAddress, isAddressEqual, recoverMessageAddress } from 'viem';

import {
  CopyrightClaimJob,
  CopyrightClaimStatus,
  CopyrightRelayMethod,
  CopyrightRelayProvider,
} from './entities/copyright-claim-job.entity';
import { RelayerService } from './relayer.service';
import { OtslessClientService } from './otsless-client.service';
import { RMCClientService } from './rmc-client.service';
import { Music } from '../music/entities/music.entity';
import { User } from '../user/entities/user.entity';
import { UserWalletBinding } from '../user/entities/user-wallet-binding.entity';
import { CreatorIdentityVault } from '../user/entities/creator-identity-vault.entity';
import { RedisService } from '../../providers/redis.service';
import { CreditsService } from '../credits/credits.service';
import {
  PrepareClaimDto,
  PreparePublishDto,
  SubmitClaimDto,
  SubmitPublishDto,
} from './dto/copyright.dto';

interface CopyrightClaimChallengeContext {
  kind: 'claim';
  challengeId: string;
  userId: string;
  musicId: string;
  walletAddress: string;
  ruid: string;
  auid: string;
  puid: string;
  puidSchemaVersion: string | null;
  validAfter: number;
  validBefore: number;
  nonce: string;
}

interface CopyrightPublishChallengeContext {
  kind: 'publish';
  challengeId: string;
  jobId: string;
  userId: string;
  musicId: string;
  walletAddress: string;
  ruid: string;
  auid: string;
  puid: string;
  puidSchemaVersion: string | null;
  validAfter: number;
  validBefore: number;
  nonce: string;
}

type CopyrightAuthorizationChallengeContext =
  | CopyrightClaimChallengeContext
  | CopyrightPublishChallengeContext;

@Injectable()
export class CopyrightService {
  private readonly logger = new Logger(CopyrightService.name);

  constructor(
    @InjectRepository(CopyrightClaimJob)
    private readonly claimJobRepository: Repository<CopyrightClaimJob>,
    @InjectRepository(Music)
    private readonly musicRepository: Repository<Music>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(UserWalletBinding)
    private readonly walletBindingRepository: Repository<UserWalletBinding>,
    @InjectRepository(CreatorIdentityVault)
    private readonly creatorIdentityVaultRepository: Repository<CreatorIdentityVault>,
    @InjectQueue('copyright-claim')
    private readonly copyrightClaimQueue: Queue<{ jobId: string; operation: 'claim' | 'publish' }>,
    @InjectQueue('copyright-anchor')
    private readonly copyrightAnchorQueue: Queue<{ jobId: string }>,
    private readonly relayerService: RelayerService,
    private readonly otslessClientService: OtslessClientService,
    private readonly rmcClient: RMCClientService,
    private readonly redisService: RedisService,
    private readonly dataSource: DataSource,
    private readonly creditsService: CreditsService,
  ) {}

  // ==================== 钱包绑定 ====================

  async prepareWalletBinding(
    userId: string,
    walletAddress: string,
  ): Promise<{
    nonce: string;
    validAfter: number;
    validBefore: number;
    message: string;
  }> {
    // 检查钱包是否已被绑定
    const existing = await this.walletBindingRepository.findOne({
      where: { walletAddress: walletAddress.toLowerCase() },
    });

    if (existing) {
      throw new BadRequestException('该钱包地址已被绑定');
    }

    // 生成绑定消息
    const nonce = crypto.randomBytes(32).toString('hex');
    const now = Math.floor(Date.now() / 1000);
    const validAfter = now - 60;
    const validBefore = now + 3600;

    const message = `Bind wallet to Emotion Music\nAddress: ${walletAddress}\nNonce: ${nonce}\nValid: ${validAfter} - ${validBefore}`;

    await this.redisService.set(
      this.getWalletBindingChallengeKey(userId, walletAddress),
      JSON.stringify({
        walletAddress: walletAddress.toLowerCase(),
        nonce,
        validAfter,
        validBefore,
        message,
      }),
      3600,
    );

    return { nonce, validAfter, validBefore, message };
  }

  async bindWallet(
    userId: string,
    walletAddress: string,
    signature: string,
  ): Promise<{ success: boolean }> {
    const challengeKey = this.getWalletBindingChallengeKey(userId, walletAddress);
    const challengeRaw = await this.redisService.get(challengeKey);

    if (!challengeRaw) {
      throw new BadRequestException('绑定签名已过期，请重新发起钱包绑定');
    }

    const challenge = JSON.parse(challengeRaw) as {
      walletAddress: string;
      nonce: string;
      validAfter: number;
      validBefore: number;
      message: string;
    };

    const now = Math.floor(Date.now() / 1000);
    if (now < challenge.validAfter || now > challenge.validBefore) {
      await this.redisService.del(challengeKey);
      throw new BadRequestException('钱包绑定授权已过期，请重新发起');
    }

    const recoveredAddress = await recoverMessageAddress({
      message: challenge.message,
      signature: signature as `0x${string}`,
    });

    if (
      !isAddressEqual(
        getAddress(recoveredAddress),
        getAddress(challenge.walletAddress as `0x${string}`),
      )
    ) {
      throw new BadRequestException('签名验证失败');
    }

    const existing = await this.walletBindingRepository.findOne({
      where: { userId },
    });

    const binding =
      existing ||
      this.walletBindingRepository.create({
        userId,
      });

    binding.walletAddress = walletAddress.toLowerCase();
    binding.isVerified = true;
    binding.verifiedAt = new Date();

    await this.walletBindingRepository.save(binding);
    await this.redisService.del(challengeKey);

    // 更新用户记录
    await this.userRepository.update({ id: userId }, {
      walletAddress: walletAddress.toLowerCase(),
    });

    return { success: true };
  }

  async getWalletBinding(userId: string): Promise<UserWalletBinding | null> {
    return this.walletBindingRepository.findOne({
      where: { userId },
    });
  }

  // ==================== 版权声明 ====================

  async prepareClaim(
    userId: string,
    musicId: string,
    dto: PrepareClaimDto,
  ): Promise<{
    challengeId: string;
    domain: any;
    types: any;
    value: any;
  }> {
    // 获取音乐信息
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    if (music.authorId !== userId) {
      throw new ForbiddenException('只能为自己的音乐申请版权');
    }

    // 检查是否已申请
    const existing = await this.claimJobRepository.findOne({
      where: { musicId, userId },
    });

    if (existing && existing.status !== CopyrightClaimStatus.FAILED) {
      throw new BadRequestException('该音乐已申请或正在申请版权');
    }

    const walletAddress = this.normalizeWalletAddress(dto.walletAddress);

    // 优先使用保险箱中保存的 identityHash；若未保存，则允许前端在本次 prepare 中显式传入 puid 兜底
    const auid = await this.calculateAUID(music.storageKey || music.id);
    const { puid, schemaVersion: puidSchemaVersion } = await this.resolvePuidForClaim(
      userId,
      dto.puid,
      dto.schemaVersion,
    );
    const ruid = this.calculateRUID(auid, puid);

    // 准备签名数据
    const authData = this.relayerService.prepareClaimAuthorization(
      ruid,
      walletAddress,
    );

    const challengeId = crypto.randomUUID();
    const challenge: CopyrightClaimChallengeContext = {
      kind: 'claim',
      challengeId,
      userId,
      musicId,
      walletAddress,
      ruid,
      auid,
      puid,
      puidSchemaVersion,
      validAfter: authData.validAfter,
      validBefore: authData.validBefore,
      nonce: authData.nonce,
    };

    await this.storeAuthorizationChallenge(challenge);

    return {
      challengeId,
      ...authData,
    };
  }

  async submitClaim(
    userId: string,
    musicId: string,
    dto: SubmitClaimDto,
  ): Promise<{ jobId: string; status: string; message: string }> {
    const music = await this.musicRepository.findOne({
      where: { id: musicId },
    });

    if (!music) {
      throw new NotFoundException('音乐不存在');
    }

    if (music.authorId !== userId) {
      throw new ForbiddenException('只能为自己的音乐申请版权');
    }

    const walletAddress = this.normalizeWalletAddress(dto.walletAddress);

    const challenge = await this.getAuthorizationChallenge<CopyrightClaimChallengeContext>(
      dto.challengeId,
      'claim',
    );

    if (challenge.userId !== userId || challenge.musicId !== musicId) {
      throw new BadRequestException('版权声明 challenge 无效或不匹配');
    }

    if (challenge.walletAddress !== walletAddress) {
      throw new BadRequestException('提交的钱包地址与 challenge 不一致');
    }

    // 验证签名
    const { valid, error } = this.relayerService.validateAuthorizationWindow(
      challenge.validAfter,
      challenge.validBefore,
    );

    if (!valid) {
      throw new BadRequestException(error);
    }

    const { valid: sigValid } = await this.relayerService.verifyClaimSignature(
      {
        ruid: challenge.ruid,
        claimant: challenge.walletAddress,
        validAfter: challenge.validAfter,
        validBefore: challenge.validBefore,
        nonce: challenge.nonce,
      },
      dto.signature,
    );

    if (!sigValid) {
      throw new BadRequestException('签名验证失败');
    }

    // 检查是否已存在；失败任务允许复用原记录重试
    const existing = await this.claimJobRepository.findOne({
      where: { ruid: challenge.ruid },
    });

    if (existing && existing.status !== CopyrightClaimStatus.FAILED) {
      throw new BadRequestException('该版权声明已存在');
    }

    const relayProvider = this.otslessClientService.isEnabled()
      ? CopyrightRelayProvider.OTSLESS
      : CopyrightRelayProvider.LOCAL;

    const job = existing
      ? Object.assign(existing, {
          musicId,
          userId,
          ruid: challenge.ruid,
          auid: challenge.auid,
          puid: challenge.puid,
          puidSchemaVersion: challenge.puidSchemaVersion,
          walletAddress,
          claimantAddress: walletAddress,
          publishAddress: existing.publishAddress ?? null,
          status: CopyrightClaimStatus.CLAIM_REQUESTED,
          errorMessage: null,
          relayProvider,
          relayMethod: CopyrightRelayMethod.CLAIM,
          relayJobId: null,
          relayStatus: null,
          relayErrorCode: null,
          relayErrorMessage: null,
          relayLastSyncedAt: null,
          claimTxHash: null,
          claimBlockNumber: null,
          claimTimestamp: null,
          batchId: null,
          batchRoot: null,
          merkleProof: null,
          btcTxHash: null,
          btcBlockHeight: null,
          btcBlockHash: null,
          btcTimestamp: null,
          otsProof: null,
          certificateId: null,
          completedAt: null,
        })
      : this.claimJobRepository.create({
          musicId,
          userId,
          ruid: challenge.ruid,
          auid: challenge.auid,
          puid: challenge.puid,
          puidSchemaVersion: challenge.puidSchemaVersion,
          walletAddress,
          claimantAddress: walletAddress,
          status: CopyrightClaimStatus.CLAIM_REQUESTED,
          relayProvider,
          relayMethod: CopyrightRelayMethod.CLAIM,
        });

    await this.claimJobRepository.save(job);

    try {
      if (this.otslessClientService.isEnabled()) {
        const relayJob = await this.otslessClientService.enqueueClaim({
          authorization: {
            ruid: challenge.ruid,
            claimant: walletAddress,
            validAfter: String(challenge.validAfter),
            validBefore: String(challenge.validBefore),
            nonce: challenge.nonce,
          },
          signature: dto.signature,
        });

        job.relayJobId = relayJob.jobId;
        job.relayStatus = relayJob.status;
      } else {
        const { txHash } = await this.relayerService.submitClaimWithAuthorization(
          {
            ruid: challenge.ruid,
            claimant: walletAddress,
            validAfter: challenge.validAfter,
            validBefore: challenge.validBefore,
            nonce: challenge.nonce,
          },
          dto.signature,
        );

        job.claimTxHash = txHash;
        job.relayStatus = 'broadcasted';
      }

      job.status = CopyrightClaimStatus.PROCESSING;
      job.relayLastSyncedAt = new Date();
      await this.claimJobRepository.save(job);
      await this.musicRepository.update(
        { id: musicId },
        {
          claimantAddress: walletAddress,
        },
      );
      await this.rememberLastSigningContext(
        userId,
        walletAddress,
        dto.signingMethod,
        dto.providerName,
      );
      await this.deleteAuthorizationChallenge(dto.challengeId);

      await this.copyrightClaimQueue.add(
        'sync-claim',
        { jobId: job.id, operation: 'claim' },
        {
          jobId: job.id,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
          removeOnComplete: {
            count: 1000,
            age: 7 * 24 * 3600,
          },
          removeOnFail: {
            count: 5000,
            age: 30 * 24 * 3600,
          },
        },
      );
    } catch (error) {
      job.status = CopyrightClaimStatus.FAILED;
      job.errorMessage = error.message;
      job.relayErrorMessage = error.message;
      job.relayLastSyncedAt = new Date();
      await this.claimJobRepository.save(job);
      throw new BadRequestException(`提交失败: ${error.message}`);
    }

    return {
      jobId: job.id,
      status: job.status,
      message: '版权声明已提交，等待处理',
    };
  }

  async getClaimJob(jobId: string, userId: string) {
    const job = await this.claimJobRepository.findOne({
      where: { id: jobId },
      relations: ['music'],
    });

    if (!job) {
      throw new NotFoundException('任务不存在');
    }

    if (job.userId !== userId) {
      throw new ForbiddenException('无权查看此任务');
    }

    const syncedJob = await this.syncClaimJobState(job);

    return {
      id: syncedJob.id,
      ruid: syncedJob.ruid,
      auid: syncedJob.auid,
      puid: syncedJob.puid,
      puidSchemaVersion: syncedJob.puidSchemaVersion,
      claimantAddress: syncedJob.claimantAddress ?? syncedJob.walletAddress,
      publishAddress: syncedJob.publishAddress,
      walletAddress: syncedJob.claimantAddress ?? syncedJob.walletAddress,
      status: syncedJob.status,
      claimTxHash: syncedJob.claimTxHash,
      relayProvider: syncedJob.relayProvider,
      relayMethod: syncedJob.relayMethod,
      relayJobId: syncedJob.relayJobId,
      relayStatus: syncedJob.relayStatus,
      relayErrorCode: syncedJob.relayErrorCode,
      relayErrorMessage: syncedJob.relayErrorMessage,
      relayLastSyncedAt: syncedJob.relayLastSyncedAt,
      publishTxHash: syncedJob.publishTxHash,
      publishRelayProvider: syncedJob.publishRelayProvider,
      publishRelayJobId: syncedJob.publishRelayJobId,
      publishRelayStatus: syncedJob.publishRelayStatus,
      publishRelayErrorCode: syncedJob.publishRelayErrorCode,
      publishRelayErrorMessage: syncedJob.publishRelayErrorMessage,
      publishRelayLastSyncedAt: syncedJob.publishRelayLastSyncedAt,
      publishedAt: syncedJob.publishedAt,
      batchId: syncedJob.batchId,
      btcTxHash: syncedJob.btcTxHash,
      btcBlockHeight: syncedJob.btcBlockHeight,
      btcTimestamp: syncedJob.btcTimestamp,
      certificateId: syncedJob.certificateId,
      errorMessage: syncedJob.errorMessage,
      createdAt: syncedJob.createdAt,
      completedAt: syncedJob.completedAt,
    };
  }

  async getMusicCopyright(musicId: string) {
    const job = await this.claimJobRepository.findOne({
      where: { musicId },
    });

    if (!job) {
      return { isCertified: false };
    }

    const syncedJob = await this.syncClaimJobState(job);

    // 从 RMC 获取完整证明
    const proof = await this.rmcClient.getProof(syncedJob.ruid);

    return {
      jobId: syncedJob.id,
      isCertified: syncedJob.status === CopyrightClaimStatus.ANCHORED,
      ruid: syncedJob.ruid,
      auid: syncedJob.auid,
      puid: syncedJob.puid,
      puidSchemaVersion: syncedJob.puidSchemaVersion,
      claimantAddress: syncedJob.claimantAddress ?? syncedJob.walletAddress,
      publishAddress: syncedJob.publishAddress,
      walletAddress: syncedJob.claimantAddress ?? syncedJob.walletAddress,
      certificateId: syncedJob.certificateId,
      claimTxHash: syncedJob.claimTxHash,
      relayProvider: syncedJob.relayProvider,
      relayMethod: syncedJob.relayMethod,
      relayJobId: syncedJob.relayJobId,
      relayStatus: syncedJob.relayStatus,
      relayErrorCode: syncedJob.relayErrorCode,
      relayErrorMessage: syncedJob.relayErrorMessage,
      relayLastSyncedAt: syncedJob.relayLastSyncedAt,
      publishTxHash: syncedJob.publishTxHash,
      publishRelayProvider: syncedJob.publishRelayProvider,
      publishRelayJobId: syncedJob.publishRelayJobId,
      publishRelayStatus: syncedJob.publishRelayStatus,
      publishRelayErrorCode: syncedJob.publishRelayErrorCode,
      publishRelayErrorMessage: syncedJob.publishRelayErrorMessage,
      publishRelayLastSyncedAt: syncedJob.publishRelayLastSyncedAt,
      publishedAt: syncedJob.publishedAt,
      batchId: syncedJob.batchId,
      merkleProof: syncedJob.merkleProof,
      btcInfo: syncedJob.btcTxHash ? {
        txHash: syncedJob.btcTxHash,
        blockHeight: syncedJob.btcBlockHeight,
        blockHash: syncedJob.btcBlockHash,
        timestamp: syncedJob.btcTimestamp,
      } : null,
      otsProof: syncedJob.otsProof,
      status: syncedJob.status,
      createdAt: syncedJob.createdAt,
    };
  }

  private async syncClaimJobState(job: CopyrightClaimJob): Promise<CopyrightClaimJob> {
    let mutated = false;

    if (
      job.relayProvider === CopyrightRelayProvider.OTSLESS &&
      job.relayStatus === 'confirmed' &&
      job.status !== CopyrightClaimStatus.CLAIMED &&
      job.status !== CopyrightClaimStatus.ANCHORED
    ) {
      job.status = CopyrightClaimStatus.CLAIMED;
      job.claimTimestamp = job.claimTimestamp || new Date();
      (job as any).completedAt = new Date();
      (job as any).errorMessage = null;
      await this.enqueueAnchorJob(job.id);
      mutated = true;
    }

    if (job.status !== CopyrightClaimStatus.ANCHORED) {
      const record = await this.rmcClient.getContractRecord(job.ruid);

      if (record) {
        if (job.status !== CopyrightClaimStatus.CLAIMED) {
          job.status = CopyrightClaimStatus.CLAIMED;
          job.claimTimestamp = job.claimTimestamp || new Date();
          (job as any).completedAt = new Date();
          (job as any).errorMessage = null;
          await this.enqueueAnchorJob(job.id);
          mutated = true;
        }

        if (job.claimBlockNumber !== record.submitBlock) {
          job.claimBlockNumber = record.submitBlock;
          mutated = true;
        }
      }
    }

    if (job.status === CopyrightClaimStatus.CLAIMED || job.status === CopyrightClaimStatus.ANCHORED) {
      await this.grantCopyrightReward(job);

      const proof = await this.rmcClient.getProof(job.ruid);

      if (proof && proof.verified) {
        job.status = CopyrightClaimStatus.ANCHORED;
        job.batchId =
          proof.batchId !== undefined && proof.batchId !== null ? proof.batchId.toString() : job.batchId;
        job.merkleProof = (proof.merkleProof as any) || job.merkleProof;

        if (proof.otsProof) {
          job.btcTxHash = proof.otsProof.btcTxId;
          job.btcBlockHash = proof.otsProof.btcBlockHash;
          job.btcTimestamp = proof.otsProof.btcBlockTime;
          job.otsProof = proof.otsProof.proof;
        }

        if (!job.certificateId) {
          job.certificateId = this.generateCertificateId(job.ruid);
        }

        job.completedAt = new Date();
        mutated = true;

        await this.musicRepository.update(
          { id: job.musicId },
          {
            isCertified: true,
            certificateId: job.certificateId,
          },
        );
      } else if (job.status === CopyrightClaimStatus.CLAIMED) {
        await this.enqueueAnchorJob(job.id);
      }
    }

    if (mutated) {
      await this.claimJobRepository.save(job);
    }

    return job;
  }

  private async grantCopyrightReward(job: CopyrightClaimJob): Promise<void> {
    try {
      await this.creditsService.rewardCopyrightRegistration(job.userId, {
        musicId: job.musicId,
        ruid: job.ruid,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to reward copyright registration for user ${job.userId}: ${error.message}`,
      );
    }
  }

  private async enqueueClaimSyncJob(jobId: string): Promise<void> {
    try {
      await this.copyrightClaimQueue.add(
        'sync-claim',
        { jobId, operation: 'claim' },
        {
          jobId,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
          removeOnComplete: {
            count: 1000,
            age: 7 * 24 * 3600,
          },
          removeOnFail: {
            count: 5000,
            age: 30 * 24 * 3600,
          },
        },
      );
    } catch (error) {
      if (String(error?.message || '').includes('Job is already waiting')) {
        return;
      }

      this.logger.warn(`Failed to enqueue copyright claim sync job ${jobId}: ${error.message}`);
    }
  }

  private generateCertificateId(ruid: string): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const hash = ruid.slice(2, 10).toUpperCase();
    return `EM-${timestamp}-${hash}`;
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

  // ==================== 版权发布 ====================

  async preparePublish(
    userId: string,
    musicId: string,
    dto: PreparePublishDto,
  ): Promise<{
    challengeId: string;
    domain: any;
    types: any;
    value: any;
  }> {
    const job = await this.claimJobRepository.findOne({
      where: { musicId, userId },
    });

    if (!job) {
      throw new NotFoundException('版权声明不存在');
    }

    if (job.status !== CopyrightClaimStatus.CLAIMED &&
        job.status !== CopyrightClaimStatus.ANCHORED) {
      throw new BadRequestException('版权声明尚未完成');
    }

    const walletAddress = this.normalizeWalletAddress(dto.walletAddress);

    if (!job.auid || !job.puid || !job.ruid) {
      throw new BadRequestException('版权记录缺少必要标识，请重新发起版权声明');
    }

    const authData = this.relayerService.preparePublishAuthorization(
      job.ruid,
      job.auid,
      job.puid,
      walletAddress,
    );

    const challengeId = crypto.randomUUID();
    const challenge: CopyrightPublishChallengeContext = {
      kind: 'publish',
      challengeId,
      jobId: job.id,
      userId,
      musicId,
      walletAddress,
      ruid: job.ruid,
      auid: job.auid,
      puid: job.puid,
      puidSchemaVersion: job.puidSchemaVersion,
      validAfter: authData.validAfter,
      validBefore: authData.validBefore,
      nonce: authData.nonce,
    };

    await this.storeAuthorizationChallenge(challenge);

    return {
      challengeId,
      ...authData,
    };
  }

  async submitPublish(
    userId: string,
    musicId: string,
    dto: SubmitPublishDto,
  ): Promise<{ jobId: string; status: string; message: string }> {
    const job = await this.claimJobRepository.findOne({
      where: { musicId, userId },
    });

    if (!job) {
      throw new NotFoundException('版权声明不存在');
    }

    if (job.publishedAt) {
      throw new BadRequestException('版权已发布');
    }

    if (
      job.publishRelayStatus &&
      ['queued', 'processing', 'broadcasted'].includes(job.publishRelayStatus)
    ) {
      throw new BadRequestException('版权发布正在处理中');
    }

    const walletAddress = this.normalizeWalletAddress(dto.walletAddress);

    const challenge = await this.getAuthorizationChallenge<CopyrightPublishChallengeContext>(
      dto.challengeId,
      'publish',
    );

    if (challenge.userId !== userId || challenge.musicId !== musicId || challenge.jobId !== job.id) {
      throw new BadRequestException('版权发布 challenge 无效或不匹配');
    }

    if (challenge.walletAddress !== walletAddress) {
      throw new BadRequestException('提交的钱包地址与 challenge 不一致');
    }

    const windowResult = this.relayerService.validateAuthorizationWindow(
      challenge.validAfter,
      challenge.validBefore,
    );

    if (!windowResult.valid) {
      throw new BadRequestException(windowResult.error);
    }

    const publishSignature = await this.relayerService.verifyPublishSignature(
      {
        ruid: challenge.ruid,
        auid: challenge.auid,
        puid: challenge.puid,
        claimant: challenge.walletAddress,
        validAfter: challenge.validAfter,
        validBefore: challenge.validBefore,
        nonce: challenge.nonce,
      },
      dto.signature,
    );

    if (!publishSignature.valid) {
      throw new BadRequestException('签名验证失败');
    }

    job.publishRelayProvider = this.otslessClientService.isEnabled()
      ? CopyrightRelayProvider.OTSLESS
      : CopyrightRelayProvider.LOCAL;
    job.publishRelayStatus = null;
    job.publishRelayJobId = null;
    job.publishRelayErrorCode = null;
    job.publishRelayErrorMessage = null;
    job.publishRelayLastSyncedAt = null;
    job.publishTxHash = null;
    job.publishAddress = walletAddress;

    if (this.otslessClientService.isEnabled()) {
      const relayJob = await this.otslessClientService.enqueuePublish({
        authorization: {
          ruid: challenge.ruid,
          auid: challenge.auid,
          puid: challenge.puid,
          claimant: walletAddress,
          validAfter: String(challenge.validAfter),
          validBefore: String(challenge.validBefore),
          nonce: challenge.nonce,
        },
        signature: dto.signature,
      });

      job.publishRelayJobId = relayJob.jobId;
      job.publishRelayStatus = relayJob.status;
      job.publishRelayLastSyncedAt = new Date();
      await this.claimJobRepository.save(job);
      await this.musicRepository.update(
        { id: musicId },
        {
          publishAddress: walletAddress,
        },
      );
      await this.rememberLastSigningContext(
        userId,
        walletAddress,
        dto.signingMethod,
        dto.providerName,
      );
      await this.deleteAuthorizationChallenge(dto.challengeId);

      await this.copyrightClaimQueue.add(
        'sync-publish',
        { jobId: job.id, operation: 'publish' },
        {
          jobId: `publish-${job.id}`,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
          removeOnComplete: {
            count: 1000,
            age: 7 * 24 * 3600,
          },
          removeOnFail: {
            count: 5000,
            age: 30 * 24 * 3600,
          },
        },
      );

      return {
        jobId: job.id,
        status: relayJob.status,
        message: '版权发布已提交，等待上链',
      };
    }

    const { txHash } = await this.relayerService.submitPublishWithAuthorization(
      {
        ruid: challenge.ruid,
        auid: challenge.auid,
        puid: challenge.puid,
        claimant: walletAddress,
        validAfter: challenge.validAfter,
        validBefore: challenge.validBefore,
        nonce: challenge.nonce,
      },
      dto.signature,
    );

    job.publishTxHash = txHash;
    job.publishRelayStatus = 'broadcasted';
    job.publishRelayLastSyncedAt = new Date();
    await this.claimJobRepository.save(job);
    await this.musicRepository.update(
      { id: musicId },
      {
        publishAddress: walletAddress,
      },
    );
    await this.rememberLastSigningContext(
      userId,
      walletAddress,
      dto.signingMethod,
      dto.providerName,
    );
    await this.deleteAuthorizationChallenge(dto.challengeId);

    await this.copyrightClaimQueue.add(
      'sync-publish',
      { jobId: job.id, operation: 'publish' },
      {
        jobId: `publish-${job.id}`,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: {
          count: 1000,
          age: 7 * 24 * 3600,
        },
        removeOnFail: {
          count: 5000,
          age: 30 * 24 * 3600,
        },
      },
    );

    return {
      jobId: job.id,
      status: 'broadcasted',
      message: '版权发布已提交，等待上链',
    };
  }

  // ==================== 冲突检测 ====================

  async checkConflict(auid: string) {
    return this.rmcClient.checkConflict(auid);
  }

  // ==================== 私有方法 ====================

  private async calculateAUID(assetIdentifier: string): Promise<string> {
    const sha256Hash = crypto.createHash('sha256').update(assetIdentifier).digest();
    return this.toHex(keccak_256(sha256Hash));
  }

  private calculateRUID(auid: string, puid: string): string {
    return this.toHex(
      keccak_256(
        Buffer.concat([
          Buffer.from(auid.slice(2), 'hex'),
          Buffer.from(puid.slice(2), 'hex'),
        ]),
      ),
    );
  }

  private async resolvePuidForClaim(
    userId: string,
    explicitPuid?: string,
    explicitSchemaVersion?: string,
  ): Promise<{ puid: string; schemaVersion: string | null }> {
    if (explicitPuid) {
      return {
        puid: explicitPuid,
        schemaVersion: explicitSchemaVersion ?? null,
      };
    }

    const vault = await this.creatorIdentityVaultRepository.findOne({
      where: { userId },
    });

    if (vault?.identityHash && !vault.deletedAt) {
      return {
        puid: vault.identityHash,
        schemaVersion: vault.schemaVersion ?? null,
      };
    }

    throw new BadRequestException(
      '未找到可用的 PUID，请先在创作者身份保险箱中保存 identityHash，或在 prepare 请求中显式提交 puid',
    );
  }

  private toHex(value: Uint8Array): string {
    return `0x${Buffer.from(value).toString('hex')}`;
  }

  private normalizeWalletAddress(walletAddress: string): string {
    try {
      return getAddress(walletAddress as `0x${string}`).toLowerCase();
    } catch {
      throw new BadRequestException('钱包地址格式无效');
    }
  }

  private async rememberLastSigningContext(
    userId: string,
    walletAddress: string,
    signingMethod?: 'plugin' | 'embedded' | 'walletconnect',
    providerName?: string,
  ): Promise<void> {
    await this.userRepository.update(
      { id: userId },
      {
        lastSigningWalletAddress: walletAddress,
        lastSigningMethod: signingMethod ?? null,
        lastSigningProviderName: providerName ?? null,
        lastSignedAt: new Date(),
      },
    );
  }

  private getWalletBindingChallengeKey(userId: string, walletAddress: string): string {
    return `wallet-binding:${userId}:${walletAddress.toLowerCase()}`;
  }

  private getAuthorizationChallengeKey(challengeId: string): string {
    return `copyright-auth:${challengeId}`;
  }

  private async storeAuthorizationChallenge(
    challenge: CopyrightAuthorizationChallengeContext,
  ): Promise<void> {
    const ttlSeconds = Math.max(
      60,
      challenge.validBefore - Math.floor(Date.now() / 1000) + 60,
    );

    await this.redisService.set(
      this.getAuthorizationChallengeKey(challenge.challengeId),
      JSON.stringify(challenge),
      ttlSeconds,
    );
  }

  private async getAuthorizationChallenge<T extends CopyrightAuthorizationChallengeContext>(
    challengeId: string,
    expectedKind: T['kind'],
  ): Promise<T> {
    const raw = await this.redisService.get(this.getAuthorizationChallengeKey(challengeId));

    if (!raw) {
      throw new BadRequestException('签名 challenge 不存在或已过期，请重新 prepare');
    }

    let parsed: CopyrightAuthorizationChallengeContext;

    try {
      parsed = JSON.parse(raw) as CopyrightAuthorizationChallengeContext;
    } catch {
      throw new BadRequestException('签名 challenge 已损坏，请重新 prepare');
    }

    if (parsed.kind !== expectedKind) {
      throw new BadRequestException('签名 challenge 类型不匹配，请重新 prepare');
    }

    return parsed as T;
  }

  private async deleteAuthorizationChallenge(challengeId: string): Promise<void> {
    await this.redisService.del(this.getAuthorizationChallengeKey(challengeId));
  }
}
