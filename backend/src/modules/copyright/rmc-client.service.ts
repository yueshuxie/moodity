import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createPublicClient,
  http,
  parseAbi,
  type Address,
  type Hex,
} from 'viem';

interface RPCResponse<T> {
  jsonrpc: string;
  id: number;
  result?: T;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

interface ClaimRecord {
  ruid: string;
  auid: string;
  puid: string;
  claimant: string;
  owner: string;
  submitBlock: number;
  submitTime: number;
  published: boolean;
  publishBlock?: number;
  publishTime?: number;
  batchId?: string;
  isAnchored: boolean;
}

interface ProofResult {
  ruid: string;
  batchId?: number | string;
  merkleProof?: {
    leafIndex: number;
    path: string[];
    pathDirection: boolean[];
    rootHash: string;
  };
  otsProof?: {
    rootHash: string;
    btcBlockHash: string;
    btcBlockTime: number;
    btcTxId: string;
    proof: string;
  };
  verified: boolean;
  error?: string;
}

export interface ConflictResult {
  auid: string;
  hasConflict: boolean;
  claimCount: number;
  claims: ClaimRecord[];
  earliest?: ClaimRecord;
}

@Injectable()
export class RMCClientService {
  private readonly logger = new Logger(RMCClientService.name);
  private readonly rpcUrl: string;
  private readonly contractAddress: Address;
  private readonly publicClient;
  private requestId = 0;

  constructor(private readonly configService: ConfigService) {
    this.rpcUrl = this.normalizeRpcUrl(
      this.configService.get<string>('RMC_RPC_URL', 'http://localhost:8545'),
    );
    this.contractAddress = this.configService.get<string>(
      'RMC_CONTRACT_ADDRESS',
      '0x0000000000000000000000000000000000009000',
    ) as Address;
    this.publicClient = createPublicClient({
      transport: http(this.rpcUrl),
    });
  }

  async getProof(ruid: string): Promise<ProofResult | null> {
    try {
      const verify = await this.callRPC<{
        ruid: string;
        verified: boolean;
        batchID?: string;
        batchId?: string;
        message?: string;
      }>('ots_verifyRUID', [ruid]);

      const batchId = verify.batchID || verify.batchId;
      if (!verify.verified || !batchId) {
        return {
          ruid,
          verified: false,
          batchId,
          error: verify.message || 'RUID not found in any batch',
        };
      }

      const [proof, batch, otsProof] = await Promise.all([
        this.callRPC<any>('ots_getProof', [ruid, batchId]),
        this.callRPC<any>('ots_getBatch', [batchId]).catch(() => null),
        this.callRPC<any>('ots_getOTSProof', [batchId]).catch(() => null),
      ]);

      return this.normalizeProofResult(ruid, batchId, proof, batch, otsProof);
    } catch (error) {
      this.logger.error(`Failed to get proof for ${ruid}: ${error.message}`);
      return null;
    }
  }

  async verifyRUID(ruid: string): Promise<{ valid: boolean; error?: string }> {
    try {
      const response = await this.callRPC<{
        verified?: boolean;
        valid?: boolean;
        message?: string;
        error?: string;
      }>('ots_verifyRUID', [ruid]);

      return {
        valid: Boolean(response.verified ?? response.valid),
        error: response.message || response.error,
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message,
      };
    }
  }

  async checkConflict(auid: string): Promise<ConflictResult | null> {
    try {
      const response = await this.callRPC<ConflictResult>('ots_checkConflict', [auid]);
      return response;
    } catch (error) {
      this.logger.error(`Failed to check conflict for ${auid}: ${error.message}`);
      return null;
    }
  }

  async getEarliestClaim(auid: string): Promise<ClaimRecord | null> {
    try {
      const response = await this.callRPC<{
        auid: string;
        exists: boolean;
        ruid: string;
        puid: string;
        claimant: string;
        submitBlock: number;
        submitTime: number;
        isAnchored: boolean;
        otsTimestamp?: number;
      }>('ots_getEarliestClaim', [auid]);

      if (!response.exists) {
        return null;
      }

      return {
        ruid: response.ruid,
        auid: response.auid,
        puid: response.puid,
        claimant: response.claimant,
        owner: response.claimant,
        submitBlock: response.submitBlock,
        submitTime: response.submitTime,
        published: false,
        isAnchored: response.isAnchored,
      };
    } catch (error) {
      this.logger.error(`Failed to get earliest claim for ${auid}: ${error.message}`);
      return null;
    }
  }

  async listByPuid(puid: string, offset = 0, limit = 20): Promise<{ items: ClaimRecord[]; total: number }> {
    try {
      const response = await this.callRPC<{
        items: ClaimRecord[];
        total: number;
        offset: number;
        limit: number;
      }>('ots_listByPuid', [puid, offset, limit]);

      return response;
    } catch (error) {
      this.logger.error(`Failed to list by PUID ${puid}: ${error.message}`);
      return { items: [], total: 0 };
    }
  }

  async listByClaimant(claimant: string, offset = 0, limit = 20): Promise<{ items: ClaimRecord[]; total: number }> {
    try {
      const response = await this.callRPC<{
        items: ClaimRecord[];
        total: number;
        offset: number;
        limit: number;
      }>('ots_listByClaimant', [claimant, offset, limit]);

      return response;
    } catch (error) {
      this.logger.error(`Failed to list by claimant ${claimant}: ${error.message}`);
      return { items: [], total: 0 };
    }
  }

  async getBatch(batchId: number): Promise<any> {
    try {
      const response = await this.callRPC<any>('ots_getBatch', [batchId]);
      return response;
    } catch (error) {
      this.logger.error(`Failed to get batch ${batchId}: ${error.message}`);
      return null;
    }
  }

  async getContractRecord(ruid: string): Promise<{
    claimant: string;
    owner: string;
    submitBlock: number;
    published: boolean;
    auid?: string;
    puid?: string;
  } | null> {
    try {
      const response = await this.publicClient.readContract({
        address: this.contractAddress,
        abi: COPYRIGHT_REGISTRY_READ_ABI,
        functionName: 'getCopyright',
        args: [ruid as Hex],
      });

      const [claimant, owner, submitBlock, published, auid, puid] = response;

      if (submitBlock === 0n) {
        return null;
      }

      return {
        claimant,
        owner,
        submitBlock: Number(submitBlock),
        published,
        auid: this.isZeroBytes32(auid) ? undefined : auid,
        puid: this.isZeroBytes32(puid) ? undefined : puid,
      };
    } catch (error) {
      this.logger.error(`Failed to get contract record for ${ruid}: ${error.message}`);
      return null;
    }
  }

  private async callRPC<T>(method: string, params: any[]): Promise<T> {
    const id = ++this.requestId;

    const response = await fetch(this.rpcUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      redirect: 'follow',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id,
        method,
        params,
      }),
    });

    if (!response.ok) {
      throw new Error(`RPC request failed: ${response.status}`);
    }

    const raw = await response.text();
    if (!raw) {
      throw new Error(`RPC ${method} returned an empty response body`);
    }

    let data: RPCResponse<T>;
    try {
      data = JSON.parse(raw) as RPCResponse<T>;
    } catch (error) {
      const preview = raw.slice(0, 120).replace(/\s+/g, ' ');
      throw new Error(`RPC ${method} returned non-JSON response: ${preview}`);
    }

    if (data.error) {
      throw new Error(`RPC error: ${data.error.message}`);
    }

    return data.result as T;
  }

  private normalizeRpcUrl(value: string): string {
    if (!value) {
      return 'http://localhost:8545';
    }

    if (value === 'http://redmansion.io/srpc') {
      return 'https://redmansion.io/srpc';
    }

    return value;
  }

  private isZeroBytes32(value: string): boolean {
    return /^0x0{64}$/i.test(value);
  }

  private normalizeProofResult(
    ruid: string,
    batchId: string,
    proof: any,
    batch: any,
    otsProof: any,
  ): ProofResult {
    const normalizedBatchId = this.normalizeBatchId(proof?.batchId ?? proof?.batchID ?? batchId);
    const rootHash =
      proof?.rootHash ||
      proof?.merkleProof?.rootHash ||
      otsProof?.rootHash ||
      batch?.rootHash ||
      batch?.batchRoot;

    const normalizedMerkleProof =
      proof?.merkleProof && typeof proof.merkleProof === 'object'
        ? {
            leafIndex: Number(proof.merkleProof.leafIndex ?? proof.leafIndex ?? 0),
            path: Array.isArray(proof.merkleProof.path) ? proof.merkleProof.path : [],
            pathDirection: Array.isArray(proof.merkleProof.pathDirection)
              ? proof.merkleProof.pathDirection
              : Array.isArray(proof.merkleProof.directions)
                ? proof.merkleProof.directions
                : [],
            rootHash: proof.merkleProof.rootHash || rootHash || '',
          }
        : rootHash
          ? {
              leafIndex: Number(proof?.leafIndex ?? 0),
              path: [],
              pathDirection: [],
              rootHash,
            }
          : undefined;

    const normalizedOTSProof =
      proof?.otsProof && typeof proof.otsProof === 'object'
        ? {
            rootHash: proof.otsProof.rootHash || rootHash || '',
            btcBlockHash: proof.otsProof.btcBlockHash || '',
            btcBlockTime: Number(proof.otsProof.btcBlockTime ?? 0),
            btcTxId: proof.otsProof.btcTxId || '',
            proof: proof.otsProof.proof || '',
          }
        : otsProof
          ? {
              rootHash: otsProof.rootHash || rootHash || '',
              btcBlockHash: otsProof.btcBlockHash || '',
              btcBlockTime: Number(otsProof.btcBlockTime ?? otsProof.btcTimestamp ?? 0),
              btcTxId: otsProof.btcTxId || otsProof.btcTxID || '',
              proof: otsProof.proof || otsProof.otsProof || '',
            }
          : undefined;

    return {
      ruid,
      batchId: normalizedBatchId,
      merkleProof: normalizedMerkleProof,
      otsProof: normalizedOTSProof,
      verified: true,
      error: '',
    };
  }

  private normalizeBatchId(value: string | number | undefined): string | number | undefined {
    if (value === undefined || value === null || value === '') {
      return undefined;
    }

    if (typeof value === 'number') {
      return value;
    }

    const parsed = Number.parseInt(value, 10);
    return Number.isNaN(parsed) ? value : parsed;
  }
}

const COPYRIGHT_REGISTRY_READ_ABI = parseAbi([
  'function getCopyright(bytes32 ruid) view returns (address claimant, address owner, uint64 submitBlock, bool published, bytes32 auid, bytes32 puid)',
]);
