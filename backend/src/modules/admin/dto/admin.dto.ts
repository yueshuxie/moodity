import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  Min,
  Max,
  MaxLength,
  IsBoolean,
  IsInt,
  IsObject,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { PresetOptionCategory } from '../../../common/constants/preset.constants';

// ==================== Report DTOs ====================

export class ReportQueryDto {
  @ApiPropertyOptional({ enum: ['pending', 'reviewing', 'resolved', 'dismissed'] })
  @IsOptional()
  @IsEnum(['pending', 'reviewing', 'resolved', 'dismissed'])
  status?: string;

  @ApiPropertyOptional({ enum: ['music', 'user', 'comment'] })
  @IsOptional()
  @IsEnum(['music', 'user', 'comment'])
  targetType?: string;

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

export class HandleReportDto {
  @ApiProperty({ enum: ['dismiss', 'takedown', 'ban_user'], description: '处理动作' })
  @IsEnum(['dismiss', 'takedown', 'ban_user'])
  action: 'dismiss' | 'takedown' | 'ban_user';

  @ApiProperty({ description: '处理备注' })
  @IsString()
  @MaxLength(500)
  note: string;
}

// ==================== Music DTOs ====================

export class TakedownMusicDto {
  @ApiProperty({ description: '下架原因' })
  @IsString()
  @MaxLength(500)
  reason: string;
}

export class RestoreMusicDto {
  @ApiProperty({ description: '恢复原因' })
  @IsString()
  @MaxLength(500)
  reason: string;
}

export class MusicQueryDto {
  @ApiPropertyOptional({ description: '搜索关键词（标题、描述、作者名、邮箱）' })
  @IsOptional()
  @IsString()
  search?: string;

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

export class MoodSceneQueryDto {
  @ApiPropertyOptional({ description: '搜索关键词（code / 名称 / 描述）' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: '是否启用', example: true })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === true || value === 'true',
  )
  @IsBoolean()
  enabled?: boolean;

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

export class PresetOptionQueryDto {
  @ApiPropertyOptional({
    enum: Object.values(PresetOptionCategory),
    description: '基础预设分类',
    example: PresetOptionCategory.EMOTION,
  })
  @IsOptional()
  @IsEnum(PresetOptionCategory)
  category?: PresetOptionCategory;

  @ApiPropertyOptional({ description: '搜索关键词（code / 名称 / 描述）' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: '是否启用', example: true })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined ? undefined : value === true || value === 'true',
  )
  @IsBoolean()
  enabled?: boolean;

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

export class CreatePresetOptionDto {
  @ApiProperty({
    enum: Object.values(PresetOptionCategory),
    example: PresetOptionCategory.EMOTION,
    description: '基础预设分类',
  })
  @IsEnum(PresetOptionCategory)
  category: PresetOptionCategory;

  @ApiProperty({ example: 'melancholy', description: '稳定 code' })
  @IsString()
  @MaxLength(64)
  code: string;

  @ApiPropertyOptional({ example: true, description: '是否启用' })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ example: 1, description: '显示顺序' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  displayOrder?: number;

  @ApiPropertyOptional({ example: '🌙', description: '图标 / emoji' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  icon?: string;

  @ApiProperty({
    example: { zh: '忧郁', en: 'Melancholy' },
    description: '多语言名称映射，至少需要 zh 和 en',
  })
  @IsObject()
  names: Record<string, string>;

  @ApiPropertyOptional({
    example: { zh: '适合雨夜与独处时刻', en: 'Ideal for rainy nights and reflective moments.' },
    description: '多语言描述映射',
  })
  @IsOptional()
  @IsObject()
  descriptions?: Record<string, string>;

  @ApiPropertyOptional({ example: 'emotion-melancholy', description: '主题 ID' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  themeId?: string;

  @ApiPropertyOptional({ example: 1, description: '主题版本' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  themeVersion?: number;

  @ApiPropertyOptional({ example: '#4F46E5', description: '主色调（Hex）' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  primaryColor?: string;

  @ApiPropertyOptional({ example: '#9333EA', description: '次色调（Hex）' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  secondaryColor?: string;

  @ApiPropertyOptional({ example: '135deg', description: '渐变方向' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  gradientDirection?: string;

  @ApiPropertyOptional({ example: 'default', description: '粒子类型' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  particleType?: string;

  @ApiPropertyOptional({
    example: { family: 'mood', experimental: false },
    description: '扩展元数据',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdatePresetOptionDto {
  @ApiPropertyOptional({ example: 'melancholy', description: '稳定 code' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  code?: string;

  @ApiPropertyOptional({ example: true, description: '是否启用' })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ example: 1, description: '显示顺序' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  displayOrder?: number;

  @ApiPropertyOptional({ example: '🌙', description: '图标 / emoji' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  icon?: string;

  @ApiPropertyOptional({
    example: { zh: '忧郁', en: 'Melancholy' },
    description: '多语言名称映射，传入时至少需要 zh 和 en',
  })
  @IsOptional()
  @IsObject()
  names?: Record<string, string>;

  @ApiPropertyOptional({
    example: { zh: '适合雨夜与独处时刻', en: 'Ideal for rainy nights and reflective moments.' },
    description: '多语言描述映射',
  })
  @IsOptional()
  @IsObject()
  descriptions?: Record<string, string>;

  @ApiPropertyOptional({ example: 'emotion-melancholy', description: '主题 ID' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  themeId?: string;

  @ApiPropertyOptional({ example: 1, description: '主题版本' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  themeVersion?: number;

  @ApiPropertyOptional({ example: '#4F46E5', description: '主色调（Hex）' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  primaryColor?: string;

  @ApiPropertyOptional({ example: '#9333EA', description: '次色调（Hex）' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  secondaryColor?: string;

  @ApiPropertyOptional({ example: '135deg', description: '渐变方向' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  gradientDirection?: string;

  @ApiPropertyOptional({ example: 'default', description: '粒子类型' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  particleType?: string;

  @ApiPropertyOptional({
    example: { family: 'mood', experimental: false },
    description: '扩展元数据',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class CreateMoodSceneDto {
  @ApiProperty({ example: 'midnight-insomnia', description: '稳定 code' })
  @IsString()
  @MaxLength(64)
  code: string;

  @ApiPropertyOptional({ example: true, description: '是否启用' })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ example: 1, description: '显示顺序' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  displayOrder?: number;

  @ApiPropertyOptional({ example: '🌙', description: 'emoji / 图标' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  emoji?: string;

  @ApiProperty({
    example: { zh: '深夜失眠', en: 'Midnight Insomnia' },
    description: '多语言名称映射，至少需要 zh 和 en',
  })
  @IsObject()
  names: Record<string, string>;

  @ApiPropertyOptional({
    example: { zh: '适合安静夜晚的情绪音乐', en: 'A quiet preset for late-night thoughts.' },
    description: '多语言描述映射',
  })
  @IsOptional()
  @IsObject()
  descriptions?: Record<string, string>;

  @ApiProperty({
    example: {
      emotionType: 'melancholy',
      scenePreset: 'self_listening',
      style: 'ambient',
      instruments: ['piano', 'strings'],
      tempo: 'slow',
      duration: 30,
      weather: 'rainy',
      timeOfDay: 'late_night',
    },
    description: '前端可见 defaults',
  })
  @IsObject()
  defaults: Record<string, unknown>;

  @ApiPropertyOptional({
    example: { bpm: 72, key: 'D', mode: 'minor', moodWeight: 0.92, complexity: 2, energy: 0.24 },
    description: '后台隐藏 music params',
  })
  @IsOptional()
  @IsObject()
  musicParams?: Record<string, unknown>;

  @ApiPropertyOptional({
    example: { featureFlag: 'late-night' },
    description: '扩展元数据',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateMoodSceneDto {
  @ApiPropertyOptional({ example: 'midnight-insomnia', description: '稳定 code' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  code?: string;

  @ApiPropertyOptional({ example: true, description: '是否启用' })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ example: 1, description: '显示顺序' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  displayOrder?: number;

  @ApiPropertyOptional({ example: '🌙', description: 'emoji / 图标' })
  @IsOptional()
  @IsString()
  @MaxLength(16)
  emoji?: string;

  @ApiPropertyOptional({
    example: { zh: '深夜失眠', en: 'Midnight Insomnia' },
    description: '多语言名称映射，传入时至少需要 zh 和 en',
  })
  @IsOptional()
  @IsObject()
  names?: Record<string, string>;

  @ApiPropertyOptional({
    example: { zh: '适合安静夜晚的情绪音乐', en: 'A quiet preset for late-night thoughts.' },
    description: '多语言描述映射',
  })
  @IsOptional()
  @IsObject()
  descriptions?: Record<string, string>;

  @ApiPropertyOptional({
    example: {
      emotionType: 'melancholy',
      scenePreset: 'self_listening',
      style: 'ambient',
      instruments: ['piano', 'strings'],
      tempo: 'slow',
    },
    description: '前端可见 defaults',
  })
  @IsOptional()
  @IsObject()
  defaults?: Record<string, unknown>;

  @ApiPropertyOptional({
    example: { bpm: 72, key: 'D', mode: 'minor', moodWeight: 0.92, complexity: 2, energy: 0.24 },
    description: '后台隐藏 music params',
  })
  @IsOptional()
  @IsObject()
  musicParams?: Record<string, unknown>;

  @ApiPropertyOptional({
    example: { featureFlag: 'late-night' },
    description: '扩展元数据',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

// ==================== User DTOs ====================

export class BanUserDto {
  @ApiProperty({ description: '封禁原因' })
  @IsString()
  @MaxLength(500)
  reason: string;
}

export class UnbanUserDto {
  @ApiProperty({ description: '解封原因' })
  @IsString()
  @MaxLength(500)
  reason: string;
}

// ==================== Job DTOs ====================

export class GenerationJobQueryDto {
  @ApiPropertyOptional({ enum: ['queued', 'generating', 'uploading', 'succeeded', 'failed'] })
  @IsOptional()
  @IsEnum(['queued', 'generating', 'uploading', 'succeeded', 'failed'])
  status?: string;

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

export class CopyrightJobQueryDto {
  @ApiPropertyOptional({ enum: ['claim_requested', 'processing', 'claimed', 'anchored', 'failed'] })
  @IsOptional()
  @IsEnum(['claim_requested', 'processing', 'claimed', 'anchored', 'failed'])
  status?: string;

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

// ==================== Audit Log DTOs ====================

export class AuditLogQueryDto {
  @ApiPropertyOptional({ description: '管理员 ID' })
  @IsOptional()
  @IsString()
  adminId?: string;

  @ApiPropertyOptional({ description: '操作类型' })
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional({ description: '目标类型' })
  @IsOptional()
  @IsString()
  targetType?: string;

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
