import { IsString, Matches, IsUUID, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PrepareBindWalletDto {
  @ApiProperty({ example: '0x1234...abcd', description: '钱包地址' })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/)
  walletAddress: string;
}

export class BindWalletDto {
  @ApiProperty({ example: '0x1234...abcd', description: '钱包地址' })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/)
  walletAddress: string;

  @ApiProperty({ description: '签名' })
  @IsString()
  signature: string;
}

export class PrepareClaimDto {
  @ApiProperty({
    description: '本次版权声明准备签名时使用的钱包地址',
    example: '0x1234567890abcdef1234567890abcdef12345678',
  })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/)
  walletAddress: string;

  @ApiPropertyOptional({
    description:
      '可选。若不传，后端默认使用 creator-identity-vault 中保存的 identityHash 作为 PUID；若当前账号未保存 identityHash，可显式传入由前端按当前身份 schema 规范化后生成的 PUID / identityHash（0x + 64 hex）。',
  })
  @IsOptional()
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{64}$/)
  puid?: string;

  @ApiPropertyOptional({
    description:
      '可选但建议携带。若本次显式传入 puid，建议同时传入对应的前端 schemaVersion，便于后端审计与后续兼容；若省略，则后端优先从 creator-identity-vault 中读取 schemaVersion。',
    example: 'app_cn_identity_v1',
  })
  @IsOptional()
  @IsString()
  schemaVersion?: string;
}

export class SubmitClaimDto {
  @ApiProperty({
    description:
      'prepare 阶段返回的 challengeId。后端会根据该 challenge 恢复 ruid/auid/puid、nonce 和有效时间，不需要前端重复提交。',
  })
  @IsString()
  @IsUUID()
  challengeId: string;

  @ApiProperty({ description: '钱包地址' })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/)
  walletAddress: string;

  @ApiPropertyOptional({
    description: '本次签名方式，仅用于记录用户最近一次签名方式',
    enum: ['plugin', 'embedded', 'walletconnect'],
    example: 'plugin',
  })
  @IsOptional()
  @IsString()
  @IsIn(['plugin', 'embedded', 'walletconnect'])
  signingMethod?: 'plugin' | 'embedded' | 'walletconnect';

  @ApiPropertyOptional({
    description: '本次签名的钱包来源名称，例如 MetaMask、imToken、Embedded Wallet、WalletConnect',
    example: 'MetaMask',
  })
  @IsOptional()
  @IsString()
  providerName?: string;

  @ApiProperty({ description: '签名' })
  @IsString()
  signature: string;
}

export class PreparePublishDto {
  @ApiProperty({
    description: '本次版权发布准备签名时使用的钱包地址',
    example: '0x1234567890abcdef1234567890abcdef12345678',
  })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/)
  walletAddress: string;
}

export class SubmitPublishDto {
  @ApiProperty({
    description:
      'prepare 阶段返回的 challengeId。后端会根据该 challenge 恢复 ruid/auid/puid、nonce 和有效时间，不需要前端重复提交。',
  })
  @IsString()
  @IsUUID()
  challengeId: string;

  @ApiProperty({ description: '钱包地址' })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/)
  walletAddress: string;

  @ApiPropertyOptional({
    description: '本次签名方式，仅用于记录用户最近一次签名方式',
    enum: ['plugin', 'embedded', 'walletconnect'],
    example: 'plugin',
  })
  @IsOptional()
  @IsString()
  @IsIn(['plugin', 'embedded', 'walletconnect'])
  signingMethod?: 'plugin' | 'embedded' | 'walletconnect';

  @ApiPropertyOptional({
    description: '本次签名的钱包来源名称，例如 MetaMask、imToken、Embedded Wallet、WalletConnect',
    example: 'MetaMask',
  })
  @IsOptional()
  @IsString()
  providerName?: string;

  @ApiProperty({ description: '签名' })
  @IsString()
  signature: string;
}
