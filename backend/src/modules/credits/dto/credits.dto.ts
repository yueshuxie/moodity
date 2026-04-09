import { IsString, IsOptional, IsNumber, Min, Max, Matches, IsNotEmpty } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { Transform } from 'class-transformer';

export class ApplyReferralCodeDto {
  @ApiProperty({ example: 'MU2K9X7P', description: '推荐码' })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9]{8}$/, { message: '推荐码格式不正确，需为8位字母或数字（例如 MU2K9X7P）' })
  code: string;

  @ApiPropertyOptional({ description: 'IP地址（用于防刷）' })
  @IsOptional()
  @IsString()
  ipAddress?: string;
}

export class GetCreditsDto {
  @ApiPropertyOptional({ default: 1, description: '页码' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, description: '每页数量' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
