import { IsString, IsOptional, IsEnum, IsNumber, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class ResonanceDto {
  @ApiProperty({ description: '音乐 ID' })
  @IsString()
  musicId: string;
}

export class FavoriteDto {
  @ApiProperty({ description: '音乐 ID' })
  @IsString()
  musicId: string;
}

export class FollowDto {
  @ApiProperty({ description: '目标用户 ID' })
  @IsString()
  targetUserId: string;
}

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

export class ResonatorQueryDto {
  @ApiPropertyOptional({ default: 6, minimum: 1, maximum: 12 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(12)
  limit?: number;
}
