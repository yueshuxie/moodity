import {
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { getAddress, isAddressEqual, recoverTypedDataAddress } from 'viem';
import { keccak_256 } from '@noble/hashes/sha3';

interface ClaimAuthorization {
  ruid: string;
  claimant: string;
  validAfter: number;
  validBefore: number;
  nonce: string;
}

interface PublishAuthorization {
  ruid: string;
  auid: string;
  puid: string;
  claimant: string;
  validAfter: number;
  validBefore: number;
  nonce: string;
}

@Injectable()
export class RelayerService {
  private readonly logger = new Logger(RelayerService.name);
  private readonly chainId: number;
  private readonly contractAddress: string;

  constructor(private readonly configService: ConfigService) {
    this.chainId = this.parseChainId(
      this.configService.get<string | number>('RMC_CHAIN_ID', 20260219),
    );
    this.contractAddress = this.configService.get<string>('RMC_CONTRACT_ADDRESS', '0x9000');
  }

  // ==================== 签名准备 ====================

  prepareClaimAuthorization(
    ruid: string,
    claimant: string,
  ): {
    nonce: string;
    validAfter: number;
    validBefore: number;
    domain: any;
    types: any;
    value: ClaimAuthorization;
  } {
    const now = Math.floor(Date.now() / 1000);
    const nonce = this.generateNonce();
    const validAfter = now - 60; // 1 分钟前生效
    const validBefore = now + 3600; // 1 小时后过期

    const domain = this.getEIP712Domain();
    const types = this.getClaimAuthorizationTypes();
    const value: ClaimAuthorization = {
      ruid,
      claimant,
      validAfter,
      validBefore,
      nonce,
    };

    return { nonce, validAfter, validBefore, domain, types, value };
  }

  preparePublishAuthorization(
    ruid: string,
    auid: string,
    puid: string,
    claimant: string,
  ): {
    nonce: string;
    validAfter: number;
    validBefore: number;
    domain: any;
    types: any;
    value: PublishAuthorization;
  } {
    const now = Math.floor(Date.now() / 1000);
    const nonce = this.generateNonce();
    const validAfter = now - 60;
    const validBefore = now + 3600;

    const domain = this.getEIP712Domain();
    const types = this.getPublishAuthorizationTypes();
    // 验证 PUID 必须是 bytes32 格式
    this.validateBytes32(puid, 'puid');
    const value: PublishAuthorization = {
      ruid,
      auid,
      puid,
      claimant,
      validAfter,
      validBefore,
      nonce,
    };

    return { nonce, validAfter, validBefore, domain, types, value };
  }

  // ==================== 签名验证 ====================

  async verifyClaimSignature(
    auth: ClaimAuthorization,
    signature: string,
  ): Promise<{ valid: boolean; recoveredAddress: string | null }> {
    try {
      const domain = this.getEIP712Domain();
      const types = this.getClaimAuthorizationTypes();

      const recoveredAddress = await this.recoverEIP712Address(
        domain,
        types,
        'ClaimAuthorization',
        auth,
        signature,
      );

      const valid = isAddressEqual(
        getAddress(recoveredAddress as `0x${string}`),
        getAddress(auth.claimant as `0x${string}`),
      );

      return { valid, recoveredAddress: valid ? recoveredAddress : null };
    } catch (error) {
      this.logger.error(`Failed to verify claim signature: ${error.message}`);
      return { valid: false, recoveredAddress: null };
    }
  }

  async verifyPublishSignature(
    auth: PublishAuthorization,
    signature: string,
  ): Promise<{ valid: boolean; recoveredAddress: string | null }> {
    try {
      const domain = this.getEIP712Domain();
      const types = this.getPublishAuthorizationTypes();

      // 验证 PUID 格式
      this.validateBytes32(auth.puid, 'puid');

      const recoveredAddress = await this.recoverEIP712Address(
        domain,
        types,
        'PublishAuthorization',
        auth,
        signature,
      );

      const valid = isAddressEqual(
        getAddress(recoveredAddress as `0x${string}`),
        getAddress(auth.claimant as `0x${string}`),
      );

      return { valid, recoveredAddress: valid ? recoveredAddress : null };
    } catch (error) {
      this.logger.error(`Failed to verify publish signature: ${error.message}`);
      return { valid: false, recoveredAddress: null };
    }
  }

  // ==================== 时间窗口验证 ====================

  validateAuthorizationWindow(
    validAfter: number,
    validBefore: number,
  ): { valid: boolean; error?: string } {
    const now = Math.floor(Date.now() / 1000);

    if (now < validAfter) {
      return { valid: false, error: '授权尚未生效' };
    }

    if (now > validBefore) {
      return { valid: false, error: '授权已过期' };
    }

    return { valid: true };
  }

  // ==================== 合约调用（模拟） ====================

  async submitClaimWithAuthorization(
    auth: ClaimAuthorization,
    signature: string,
  ): Promise<{ txHash: string }> {
    // TODO: 实际调用智能合约
    // 这里是模拟实现，实际需要连接到 RMC 节点

    this.logger.log(`Submitting claim with authorization for RUID: ${auth.ruid}`);

    // 模拟交易哈希
    const txHash = '0x' + crypto.randomBytes(32).toString('hex');

    return { txHash };
  }

  async submitPublishWithAuthorization(
    auth: PublishAuthorization,
    signature: string,
  ): Promise<{ txHash: string }> {
    this.logger.log(`Submitting publish with authorization for RUID: ${auth.ruid}`);

    const txHash = '0x' + crypto.randomBytes(32).toString('hex');

    return { txHash };
  }

  // ==================== 私有方法 ====================

  private getEIP712Domain() {
    return {
      name: 'CopyrightRegistry',
      version: '2',
      chainId: this.chainId,
      verifyingContract: this.contractAddress,
    };
  }

  private getClaimAuthorizationTypes() {
    return {
      ClaimAuthorization: [
        { name: 'ruid', type: 'bytes32' },
        { name: 'claimant', type: 'address' },
        { name: 'validAfter', type: 'uint256' },
        { name: 'validBefore', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' },
      ],
    };
  }

  private getPublishAuthorizationTypes() {
    return {
      PublishAuthorization: [
        { name: 'ruid', type: 'bytes32' },
        { name: 'auid', type: 'bytes32' },
        { name: 'puid', type: 'bytes32' },
        { name: 'claimant', type: 'address' },
        { name: 'validAfter', type: 'uint256' },
        { name: 'validBefore', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' },
      ],
    };
  }

  private generateNonce(): string {
    return '0x' + crypto.randomBytes(32).toString('hex');
  }

  private parseChainId(value: string | number): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value;
    }

    if (typeof value === 'string') {
      const parsed = Number.parseInt(value, 10);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }

    this.logger.warn(`Invalid RMC_CHAIN_ID value "${value}", fallback to 20260219`);
    return 20260219;
  }

  /**
   * 验证 bytes32 格式
   * 必须是 0x 开头的 66 字符十六进制字符串
   */
  private validateBytes32(value: string, fieldName: string): string {
    if (!value || !value.startsWith('0x') || value.length !== 66) {
      throw new Error(
        `${fieldName} 必须是 bytes32 格式 (0x + 64 hex chars)，当前值: ${value}`
      );
    }
    // 验证是否为有效的十六进制
    if (!/^0x[a-fA-F0-9]{64}$/.test(value)) {
      throw new Error(
        `${fieldName} 必须是有效的 bytes32 格式，包含非法字符`
      );
    }
    return value;
  }

  private async recoverEIP712Address(
    domain: any,
    types: any,
    primaryType: 'ClaimAuthorization' | 'PublishAuthorization',
    value: any,
    signature: string,
  ): Promise<string> {
    return recoverTypedDataAddress({
      domain,
      types,
      primaryType,
      message: value,
      signature: signature as `0x${string}`,
    });
  }
}
