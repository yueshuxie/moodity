import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { CopyrightService } from './copyright.service';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import {
  PrepareClaimDto,
  SubmitClaimDto,
  PreparePublishDto,
  SubmitPublishDto,
  BindWalletDto,
  PrepareBindWalletDto,
} from './dto/copyright.dto';
import { MessageResponseDto, CopyrightClaimJobStatusDto } from '../../common/dto/response.dto';

@ApiTags('版权')
@Controller('')
export class CopyrightController {
  constructor(private readonly copyrightService: CopyrightService) {}

  // ==================== 钱包绑定 ====================

  @Post('wallet-bindings/prepare')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '准备钱包绑定',
    description: '准备钱包绑定操作，返回待签名的数据。用户需要使用私钥对该数据进行签名，然后将签名提交到绑定接口。'
  })
  @ApiResponse({
    status: 200,
    description: '获取待签名数据成功',
    example: {
      walletAddress: '0x1234567890abcdef',
      message: 'Sign this message to bind your wallet...',
      nonce: 'random_nonce_value'
    }
  })
  async prepareWalletBinding(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: PrepareBindWalletDto,
  ) {
    return this.copyrightService.prepareWalletBinding(user.id, dto.walletAddress);
  }

  @Post('wallet-bindings')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '绑定钱包',
    description: '提交钱包签名，完成钱包与账户的绑定。绑定后可以使用该钱包进行版权相关的区块链操作。'
  })
  @ApiResponse({
    status: 201,
    description: '钱包绑定成功',
    example: {
      walletAddress: '0x1234567890abcdef',
      boundAt: '2024-01-15T00:00:00.000Z'
    }
  })
  @ApiResponse({
    status: 400,
    description: '签名验证失败',
    example: {
      statusCode: 400,
      message: '签名验证失败',
      error: 'Bad Request'
    }
  })
  async bindWallet(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: BindWalletDto,
  ) {
    return this.copyrightService.bindWallet(user.id, dto.walletAddress, dto.signature);
  }

  @Get('me/wallet-binding')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '获取钱包绑定状态',
    description: '获取当前用户的钱包绑定信息，包括绑定状态和钱包地址。'
  })
  @ApiResponse({
    status: 200,
    description: '已绑定钱包',
    example: {
      walletAddress: '0x1234567890abcdef',
      isBound: true,
      boundAt: '2024-01-15T00:00:00.000Z'
    }
  })
  @ApiResponse({
    status: 200,
    description: '未绑定钱包',
    example: { isBound: false }
  })
  async getWalletBinding(@CurrentUser() user: CurrentUserData) {
    const binding = await this.copyrightService.getWalletBinding(user.id);
    return binding || { isBound: false };
  }

  // ==================== 版权声明 ====================

  @Post('musics/:id/copyright-claims/prepare')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '准备版权声明（获取待签名数据）',
    description:
      '为音乐版权声明准备待签名的数据。本次请求需要显式提交当前准备用于签名的钱包地址；默认优先使用 creator-identity-vault 中保存的 identityHash 作为 PUID；如果当前账号尚未保存 identityHash，可在本次请求里显式传入 puid。后端会基于音乐计算 AUID 和 RUID，并缓存 challenge，上送签名时不需要再重复提交 AUID/PUID/nonce/有效时间。'
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '获取待签名数据成功',
    example: {
      challengeId: '550e8400-e29b-41d4-a716-446655440099',
      domain: {
        name: 'CopyrightRegistry',
        version: '2',
        chainId: 192,
        verifyingContract: '0x0000000000000000000000000000000000009000',
      },
      types: {
        ClaimAuthorization: [
          { name: 'ruid', type: 'bytes32' },
          { name: 'claimant', type: 'address' },
          { name: 'validAfter', type: 'uint256' },
          { name: 'validBefore', type: 'uint256' },
          { name: 'nonce', type: 'bytes32' },
        ],
      },
      value: {
        ruid: '0xabc123...',
        claimant: '0x1234567890abcdef1234567890abcdef12345678',
        validAfter: 1775000000,
        validBefore: 1775003600,
        nonce: '0xdef456...',
      },
    }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  @ApiBody({
    required: true,
    type: PrepareClaimDto,
    description:
      '必须提交本次签名的钱包地址。通常默认由前端当前选择的签名钱包提供；PUID 则优先取 creator-identity-vault 中的 identityHash，仅在未保存身份摘要时才需要显式传入 puid 兜底。',
  })
  async prepareClaim(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) musicId: string,
    @Body() dto: PrepareClaimDto,
  ) {
    return this.copyrightService.prepareClaim(user.id, musicId, dto);
  }

  @Post('musics/:id/copyright-claims')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: '提交版权声明',
    description:
      '提交版权声明签名。该接口只需要 prepare 阶段返回的 challengeId、本次签名钱包地址和签名；后端会从缓存 challenge 中恢复 ruid/auid/puid、nonce 与有效时间，并验证签名恢复地址与 walletAddress 一致。'
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 202,
    description: '版权声明已提交',
    example: {
      jobId: '550e8400-e29b-41d4-a716-446655440001',
      status: 'processing',
      message: '版权声明已提交，等待处理'
    }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  async submitClaim(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) musicId: string,
    @Body() dto: SubmitClaimDto,
  ) {
    return this.copyrightService.submitClaim(user.id, musicId, dto);
  }

  @Get('musics/:id/copyright')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '获取音乐版权信息',
    description: '获取指定音乐的版权信息，包括版权声明状态、区块链记录等。'
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      musicId: '550e8400-e29b-41d4-a716-446655440000',
      status: 'claimed',
      creatorAddress: '0x1234567890abcdef',
      txHash: '0xabcdef1234567890',
      claimedAt: '2024-01-15T00:00:00.000Z',
      metadataHash: 'QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco'
    }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  async getMusicCopyright(
    @Param('id', ParseUUIDPipe) musicId: string,
  ) {
    return this.copyrightService.getMusicCopyright(musicId);
  }

  @Get('copyright-jobs/:jobId')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '查询版权确权任务状态',
    description: '查询版权声明或版权发布任务的状态。任务状态包括：pending（等待中）、processing（处理中）、claimed（已确权）、anchored（已上链）、failed（失败）。'
  })
  @ApiParam({
    name: 'jobId',
    description: '任务 ID',
    example: '550e8400-e29b-41d4-a716-446655440001',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: CopyrightClaimJobStatusDto,
  })
  async getClaimJob(
    @Param('jobId') jobId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.copyrightService.getClaimJob(jobId, user.id);
  }

  // ==================== 版权发布 ====================

  @Post('musics/:id/copyright-publishes/prepare')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '准备版权发布（获取待签名数据）',
    description:
      '为音乐版权发布准备待签名数据。publish 阶段不要求前端提交 PUID；后端会从已完成的版权声明记录中取回此前使用的标识，但本次请求仍需显式提交准备用于签名的钱包地址，并缓存 challenge。'
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '获取待签名数据成功',
    example: {
      challengeId: '550e8400-e29b-41d4-a716-446655440088',
      domain: {
        name: 'CopyrightRegistry',
        version: '2',
        chainId: 192,
        verifyingContract: '0x0000000000000000000000000000000000009000',
      },
      types: {
        PublishAuthorization: [
          { name: 'ruid', type: 'bytes32' },
          { name: 'auid', type: 'bytes32' },
          { name: 'puid', type: 'bytes32' },
          { name: 'claimant', type: 'address' },
          { name: 'validAfter', type: 'uint256' },
          { name: 'validBefore', type: 'uint256' },
          { name: 'nonce', type: 'bytes32' },
        ],
      },
      value: {
        ruid: '0xabc123...',
        auid: '0xdef456...',
        puid: '0x789abc...',
        claimant: '0x1234567890abcdef1234567890abcdef12345678',
        validAfter: 1775000000,
        validBefore: 1775003600,
        nonce: '0xdef456...',
      },
    }
  })
  @ApiResponse({
    status: 400,
    description: '请先完成版权声明',
    example: {
      statusCode: 400,
      message: '请先完成版权声明',
      error: 'Bad Request'
    }
  })
  @ApiBody({
    required: true,
    type: PreparePublishDto,
    description: '必须提交本次版权发布准备签名时使用的钱包地址。',
  })
  async preparePublish(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) musicId: string,
    @Body() dto: PreparePublishDto,
  ) {
    return this.copyrightService.preparePublish(user.id, musicId, dto);
  }

  @Post('musics/:id/copyright-publishes')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: '提交版权发布',
    description:
      '提交版权发布签名。该接口只需要 prepare 阶段返回的 challengeId、本次签名钱包地址和签名；后端会从缓存 challenge 中恢复 ruid/auid/puid、nonce 与有效时间，并验证签名恢复地址与 walletAddress 一致。'
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 202,
    description: '版权发布已提交',
    example: {
      jobId: '550e8400-e29b-41d4-a716-446655440002',
      status: 'processing',
      message: '版权发布已提交，等待上链'
    }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  async submitPublish(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) musicId: string,
    @Body() dto: SubmitPublishDto,
  ) {
    return this.copyrightService.submitPublish(user.id, musicId, dto);
  }

  // ==================== 冲突检测 ====================

  @Get('copyright-conflicts')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '检测版权冲突',
    description: '通过 AUID（音乐唯一标识符）检测是否存在版权冲突。如果发现冲突，返回冲突详情。'
  })
  @ApiQuery({
    name: 'auid',
    required: true,
    description: '音乐唯一标识符 (AUID)',
    example: 'AU1234567890ABCDEF'
  })
  @ApiResponse({
    status: 200,
    description: '无冲突',
    example: { hasConflict: false }
  })
  @ApiResponse({
    status: 200,
    description: '存在冲突',
    example: {
      hasConflict: true,
      conflicts: [
        {
          auid: 'AU1234567890ABCDEF',
          musicId: '550e8400-e29b-41d4-a716-446655440000',
          claimedBy: '0x1234567890abcdef',
          claimedAt: '2024-01-10T00:00:00.000Z'
        }
      ]
    }
  })
  async checkConflict(@Query('auid') auid: string) {
    return this.copyrightService.checkConflict(auid);
  }
}
