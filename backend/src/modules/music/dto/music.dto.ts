import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  Min,
  Max,
  IsInt,
  IsArray,
  IsObject,
  IsIn,
  MaxLength,
  ArrayMaxSize,
  ValidateNested,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { EmotionType, ScenePreset } from '../../../common/constants/emotion.constants';

class MusicAdvancedConfigDto {
  @ApiPropertyOptional({
    description: '音乐风格',
    example: 'pop',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  style?: string;

  @ApiPropertyOptional({
    description: '乐器列表',
    example: ['piano', 'guitar'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  instruments?: string[];

  @ApiPropertyOptional({
    description: '声音表现/人声方式',
    example: 'rap',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  vocalStyle?: string;

  @ApiPropertyOptional({
    description: '节奏',
    example: 'medium',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  tempo?: string;

  @ApiPropertyOptional({
    description: '时长（秒）',
    example: 180,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  duration?: number;

  @ApiPropertyOptional({
    description: 'BPM',
    example: 120,
  })
  @IsOptional()
  @IsNumber()
  @Min(40)
  @Max(300)
  bpm?: number;

  @ApiPropertyOptional({
    description: '音阶',
    example: 'C',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  key?: string;

  @ApiPropertyOptional({
    description: '调式',
    example: 'major',
    enum: ['major', 'minor'],
  })
  @IsOptional()
  @IsIn(['major', 'minor'])
  mode?: 'major' | 'minor';

  @ApiPropertyOptional({
    description: '情绪强度（0~1）',
    example: 0.7,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  energy?: number;

  @ApiPropertyOptional({
    description: '复杂度（0~1）',
    example: 0.4,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  complexity?: number;

  @ApiPropertyOptional({
    description: '情绪强弱权重（0~1）',
    example: 0.5,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  moodWeight?: number;

  @ApiPropertyOptional({
    description: '高级歌词文本',
    example: '夜色慢慢落下，城市灯火亮起',
  })
  @IsOptional()
  @IsString()
  @MaxLength(600)
  lyrics?: string;

  @ApiPropertyOptional({
    description: '天气',
    example: 'rainy',
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  weather?: string;

  @ApiPropertyOptional({
    description: '时段',
    example: 'late night',
  })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  timeOfDay?: string;

  @ApiPropertyOptional({
    description: '活动',
    example: 'commuting home',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  activity?: string;

  @ApiPropertyOptional({
    description: '地点',
    example: 'subway',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  location?: string;

  @ApiPropertyOptional({
    description: '歌词语言',
    example: 'zh',
  })
  @IsOptional()
  @IsIn(['zh', 'en'])
  lyricLanguage?: 'zh' | 'en';

  @ApiPropertyOptional({
    description: '随机数种子',
    example: 42,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  seed?: number;

  @ApiPropertyOptional({
    description: 'ACE-Step步数',
    example: 80,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(240)
  numberOfSteps?: number;

  @ApiPropertyOptional({
    description: '采样器',
    example: 'euler',
  })
  @IsOptional()
  @IsIn(['euler', 'heun'])
  scheduler?: 'euler' | 'heun';

  @ApiPropertyOptional({
    description: 'CFG类型',
    example: 'apg',
  })
  @IsOptional()
  @IsIn(['apg', 'cfg', 'cfg_star'])
  guidanceType?: 'apg' | 'cfg' | 'cfg_star';

  @ApiPropertyOptional({
    description: '音频采样率',
    example: 44100,
  })
  @IsOptional()
  @IsInt()
  @Min(8000)
  @Max(192000)
  sampleRate?: number;

  @ApiPropertyOptional({
    description: '码率',
    example: 256000,
  })
  @IsOptional()
  @IsInt()
  @Min(16000)
  @Max(320000)
  bitrate?: number;

  @ApiPropertyOptional({
    description: '音频格式',
    example: 'mp3',
  })
  @IsOptional()
  @IsIn(['mp3', 'wav'])
  audioFormat?: 'mp3' | 'wav';

  @ApiPropertyOptional({ description: '随机粒度粒度', example: 0.5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  granularityScale?: number;

  @ApiPropertyOptional({ description: '引导比例', example: 7 })
  @IsOptional()
  @IsNumber()
  @Min(0.1)
  @Max(30)
  guidanceScale?: number;

  @ApiPropertyOptional({ description: 'guidanceInterval', example: 4 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(20)
  guidanceInterval?: number;

  @ApiPropertyOptional({ description: 'guidanceIntervalDecay', example: 0.05 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  guidanceIntervalDecay?: number;

  @ApiPropertyOptional({ description: 'minGuidanceScale', example: 1 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(30)
  minGuidanceScale?: number;

  @ApiPropertyOptional({ description: 'tagGuidanceScale', example: 6 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(20)
  tagGuidanceScale?: number;

  @ApiPropertyOptional({ description: 'lyricGuidanceScale', example: 1.2 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(20)
  lyricGuidanceScale?: number;
}

export class CreateMusicGenerationDto {
  @ApiProperty({
    example: '快乐的氛围，适合阳光明媚的午后，轻快的钢琴旋律',
    description: '情绪描述/提示词，用于描述想要生成的音乐情绪和风格'
  })
  @IsString()
  @MinLength(2)
  @MaxLength(2000)
  prompt: string;

  @ApiPropertyOptional({
    example: 'midnight-insomnia',
    description:
      '情绪场景预设组合 ID。建议前端先从 /api/meta/mood-scenes 获取；后端会自动注入该预设的默认情绪、场景和隐藏 musicParams，显式传入的字段优先级更高。',
  })
  @IsOptional()
  @IsString()
  moodSceneId?: string;

  @ApiPropertyOptional({
    enum: Object.values(EmotionType),
    example: EmotionType.HAPPY,
    description: '情绪标签：happy-快乐, sad-孤独, calm-平静, energetic-兴奋, romantic-思念, melancholy-失眠, hopeful-治愈, anxious-焦虑, angry-愤怒, confident-自信, passionate-热血, heartbroken-伤心, relieved-释然, nostalgic-怀旧, sweet-甜蜜, dark-暗黑, broken-破碎感'
  })
  @IsOptional()
  @IsEnum(EmotionType)
  emotionTag?: string;

  @ApiPropertyOptional({
    enum: Object.values(ScenePreset),
    example: ScenePreset.SHORT_VIDEO,
    description:
      '使用场景预设：self_listening-自己听听, social_post-发朋友圈, send_to_someone-发给某个人, short_video-短视频配乐, live_voiceover-直播/口播垫乐, cafe_restaurant-咖啡厅/餐厅, store_bgm-店铺/商场背景, fitness_running-运动/健身, bar_dj-派对/DJ/现场, brand_event-品牌/活动宣传, street_square-街头/广场。'
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  scenePreset?: string;

  @ApiPropertyOptional({
    description: '高级配置选项',
    example: {
      style: 'pop',
      instruments: ['piano', 'guitar'],
      vocalStyle: 'female',
      tempo: 'medium',
      duration: 180,
      lyrics: '夜色慢慢落下，城市灯火亮起',
      weather: 'rainy',
      timeOfDay: 'late night',
      activity: 'commuting home',
      location: 'subway',
      lyricLanguage: 'zh',
      numberOfSteps: 60,
      scheduler: 'euler',
      voiceId: 'voice_123',
      sampleRate: 44100,
      bitrate: 256000,
      audioFormat: 'mp3',
    }
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => MusicAdvancedConfigDto)
  @IsObject()
  advancedConfig?: MusicAdvancedConfigDto;
}

export class MusicQueryDto {
  @ApiPropertyOptional({
    enum: ['discover', 'my', 'favorites'],
    default: 'discover',
    description: '列表类型：discover-发现页公开音乐，my-我创建的音乐，favorites-我收藏的音乐'
  })
  @IsOptional()
  @IsEnum(['discover', 'my', 'favorites'])
  type?: 'discover' | 'my' | 'favorites';

  @ApiPropertyOptional({
    enum: ['recommended', 'hot', 'latest', 'resonance'],
    default: 'hot',
    description: '排序方式：recommended-按推荐分数，hot-按播放量，latest-按最新，resonance-按共鸣数'
  })
  @IsOptional()
  @IsEnum(['recommended', 'hot', 'latest', 'resonance'])
  sort?: 'recommended' | 'hot' | 'latest' | 'resonance';

  @ApiPropertyOptional({
    example: 'happy',
    description: '情绪标签筛选'
  })
  @IsOptional()
  @IsEnum(EmotionType)
  emotionTag?: string;

  @ApiPropertyOptional({
    example: '快乐',
    description: '搜索关键词（标题、描述）'
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    enum: ['zh', 'en'],
    example: 'en',
    description: '响应语言，优先于 Accept-Language 请求头；未传默认 en'
  })
  @IsOptional()
  @IsEnum(['zh', 'en'])
  lang?: 'zh' | 'en';

  @ApiPropertyOptional({
    default: 1,
    description: '页码，从1开始'
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    default: 20,
    description: '每页数量，默认20，最大100'
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({
    description: '按作者ID筛选音乐列表',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  authorId?: string;
}

export class UpdateVisibilityDto {
  @ApiProperty({
    enum: ['private', 'shared', 'public'],
    example: 'public',
    description: '目标可见性：private-仅自己可见，shared-已分享，public-公开可见'
  })
  @IsString()
  visibility: 'private' | 'shared' | 'public';
}

export class CreateShareLinkDto {
  @ApiPropertyOptional({
    default: true,
    description: '是否启用来源统计'
  })
  @IsOptional()
  sourceStatsEnabled?: boolean;
}

export class ReportMusicPlayDto {
  @ApiPropertyOptional({
    description: '分享令牌（播放共享/私密分享内容时需要）',
    example: 'abc123xyz',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  shareToken?: string;
}
