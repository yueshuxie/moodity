import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { ReportTargetType } from '../entities/report.entity';

export class CreateReportDto {
  @ApiProperty({
    enum: ReportTargetType,
    example: ReportTargetType.MUSIC,
    description: '举报目标类型：music-音乐，user-用户，comment-评论（当前暂未开放）',
  })
  @IsEnum(ReportTargetType)
  targetType: ReportTargetType;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '举报目标 ID',
  })
  @IsUUID()
  targetId: string;

  @ApiProperty({
    example: '内容违规',
    description: '举报原因',
  })
  @IsString()
  reason: string;

  @ApiPropertyOptional({
    example: '包含不适宜公开传播的内容',
    description: '补充说明',
  })
  @IsOptional()
  @IsString()
  description?: string;
}

export class MyReportQueryDto {
  @ApiPropertyOptional({
    default: 1,
    description: '页码，从 1 开始',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    default: 20,
    description: '每页数量，默认 20，最大 100',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
