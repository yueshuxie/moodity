import { IsString, IsOptional, IsEnum, MaxLength, IsNumber, Min, Max, Matches, IsUrl } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class PaginationDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class UpdateUserProfileDto {
  @ApiPropertyOptional({ description: '用户名', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;

  @ApiPropertyOptional({ description: '头像 URL' })
  @IsOptional()
  @IsString()
  @IsUrl({}, { message: '头像必须是合法的 URL' })
  avatar?: string;

  @ApiPropertyOptional({ description: '个人简介', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

export class UpdateCreatorInfoStorageDto {
  @ApiProperty({
    enum: ['local_only', 'server_encrypted'],
    example: 'server_encrypted',
    description:
      '实名信息保存策略。当前阶段该接口只切换策略；身份字段规范化、字段顺序和 identityHash 由前端负责，完整保险箱 CRUD 见 docs/CREATOR_IDENTITY_VAULT_MINIMAL_DESIGN.md',
  })
  @IsEnum(['local_only', 'server_encrypted'])
  storageMode: 'local_only' | 'server_encrypted';
}

export class UpsertCreatorIdentityVaultDto {
  @ApiProperty({
    example: 'app_cn_identity_v1',
    description: '前端定义的身份规范版本。当前阶段由前端负责维护和升级',
    maxLength: 100,
  })
  @IsString()
  @MaxLength(100)
  schemaVersion: string;

  @ApiProperty({
    example: '0x68104fa8fc9280c2078d74ead6518646e343ac8e41638fc9541e364cd1c0705a',
    description: '前端生成的身份哈希（bytes32 格式：0x + 64个十六进制字符）。后端仅负责保存和后续业务关联',
    maxLength: 66,
  })
  @IsString()
  @MaxLength(66)
  @Matches(/^0x[a-fA-F0-9]{64}$/, { message: 'identityHash 必须是 bytes32 格式 (0x + 64个十六进制字符)' })
  identityHash: string;

  @ApiPropertyOptional({
    example: 'sha256:3b0d...',
    description: '前端生成的密文完整性校验值，可用于恢复时校验',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  payloadChecksum?: string;

  @ApiProperty({
    example: 'base64-or-armor-ciphertext',
    description:
      '前端加密后的保险箱密文。后端不解析其内部字段、顺序或 canonical payload，仅做托管和恢复',
  })
  @IsString()
  encryptedPayload: string;
}

export class UserQueryDto {
  @ApiPropertyOptional({ description: '搜索关键词' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  pageSize?: number;
}
