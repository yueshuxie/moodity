import { CopyrightClaimProcessor } from '../jobs/processors/copyright-claim.processor';
import {
  CopyrightClaimJob,
  CopyrightClaimStatus,
  CopyrightRelayProvider,
} from '../modules/copyright/entities/copyright-claim-job.entity';

describe('CopyrightClaimProcessor', () => {
  const createClaimJob = (
    overrides: Partial<CopyrightClaimJob> = {},
  ): CopyrightClaimJob =>
    ({
      id: 'claim-job-1',
      musicId: 'music-1',
      userId: 'user-1',
      ruid: 'ruid-1',
      auid: 'auid-1',
      puid: 'puid-1',
      walletAddress: '0x123',
      status: CopyrightClaimStatus.CLAIM_REQUESTED,
      relayProvider: CopyrightRelayProvider.OTSLESS,
      relayJobId: 'relay-job-1',
      relayStatus: null,
      relayErrorCode: null,
      relayErrorMessage: null,
      relayLastSyncedAt: null,
      claimTxHash: null,
      claimBlockNumber: null,
      claimTimestamp: null,
      completedAt: null,
      retryCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    }) as CopyrightClaimJob;

  it('should mark a claim job as claimed when otsless relay is confirmed', async () => {
    const claimJob = createClaimJob();
    const jobRepository = {
      findOne: jest.fn().mockResolvedValue(claimJob),
      save: jest.fn().mockImplementation(async (entity) => entity),
    };
    const anchorQueue = {
      add: jest.fn().mockResolvedValue(undefined),
    };
    const otslessClientService = {
      getRelayJob: jest.fn().mockResolvedValue({
        status: 'confirmed',
        txHash: '0xclaimtx',
      }),
    };
    const rmcClient = {
      getContractRecord: jest.fn().mockResolvedValue({
        submitBlock: 123456,
      }),
    };
    const creditsService = {
      rewardCopyrightRegistration: jest.fn().mockResolvedValue({
        credits: 10,
        message: 'ok',
      }),
    };

    const processor = new CopyrightClaimProcessor(
      jobRepository as any,
      anchorQueue as any,
      otslessClientService as any,
      rmcClient as any,
      creditsService as any,
    );

    const result = await processor.process({
      data: { jobId: claimJob.id, operation: 'claim' },
    } as any);

    expect(result).toEqual({
      success: true,
      ruid: claimJob.ruid,
      txHash: '0xclaimtx',
    });
    expect(claimJob.status).toBe(CopyrightClaimStatus.CLAIMED);
    expect(claimJob.claimTxHash).toBe('0xclaimtx');
    expect(claimJob.claimBlockNumber).toBe(123456);
    expect(creditsService.rewardCopyrightRegistration).toHaveBeenCalledWith('user-1', {
      musicId: 'music-1',
      ruid: 'ruid-1',
    });
    expect(anchorQueue.add).toHaveBeenCalledWith(
      'anchor',
      { jobId: claimJob.id },
      expect.objectContaining({
        jobId: `anchor-${claimJob.id}`,
      }),
    );
  });

  it('should mark a claim job as failed when otsless relay fails', async () => {
    const claimJob = createClaimJob({
      status: CopyrightClaimStatus.PROCESSING,
    });
    const jobRepository = {
      findOne: jest.fn().mockResolvedValue(claimJob),
      save: jest.fn().mockImplementation(async (entity) => entity),
    };
    const anchorQueue = {
      add: jest.fn().mockResolvedValue(undefined),
    };
    const otslessClientService = {
      getRelayJob: jest.fn().mockResolvedValue({
        status: 'failed',
        errorCode: 'broadcast_error',
        errorMessage: 'execution reverted',
      }),
    };
    const rmcClient = {
      getContractRecord: jest.fn(),
    };
    const creditsService = {
      rewardCopyrightRegistration: jest.fn(),
    };

    const processor = new CopyrightClaimProcessor(
      jobRepository as any,
      anchorQueue as any,
      otslessClientService as any,
      rmcClient as any,
      creditsService as any,
    );

    await expect(
      processor.process({
        data: { jobId: claimJob.id, operation: 'claim' },
      } as any),
    ).rejects.toThrow('execution reverted');

    expect(claimJob.status).toBe(CopyrightClaimStatus.FAILED);
    expect(claimJob.relayErrorCode).toBe('broadcast_error');
    expect(claimJob.errorMessage).toBe('execution reverted');
    expect(creditsService.rewardCopyrightRegistration).not.toHaveBeenCalled();
    expect(anchorQueue.add).not.toHaveBeenCalled();
  });
});
