import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 通用分页响应
 */
export class PaginationMetaDto {
  @ApiProperty({ example: 1, description: '当前页码' })
  page: number;

  @ApiProperty({ example: 20, description: '每页数量' })
  pageSize: number;

  @ApiProperty({ example: 100, description: '总数量' })
  total: number;

  @ApiProperty({ example: 5, description: '总页数' })
  totalPages: number;

  @ApiProperty({ example: true, description: '是否有下一页' })
  hasMore: boolean;
}

/**
 * 用户信息响应
 */
export class UserInfoDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '用户 ID' })
  id: string;

  @ApiProperty({ example: '张三', description: '用户名' })
  name: string;

  @ApiProperty({ example: 'user@example.com', description: '邮箱地址' })
  email: string;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg', description: '头像 URL' })
  avatar?: string;

  @ApiProperty({ example: 'user', enum: ['user', 'admin'], description: '用户角色' })
  role: string;

  @ApiProperty({ example: 10, description: '创建的音乐数量' })
  musicCount: number;

  @ApiProperty({ example: 5, description: '认证数量' })
  certifiedCount: number;

  @ApiProperty({ example: 20, description: '收藏数量' })
  favoriteCount: number;

  @ApiProperty({ example: 100, description: '粉丝数量' })
  followersCount: number;

  @ApiProperty({ example: 50, description: '关注数量' })
  followingCount: number;

  @ApiPropertyOptional({
    example: 'server_encrypted',
    enum: ['local_only', 'server_encrypted'],
    description: '创作者身份信息保存策略',
  })
  creatorInfoStorageMode?: 'local_only' | 'server_encrypted';

  @ApiPropertyOptional({
    example: '2026-03-30T00:00:00.000Z',
    description: '最近一次云端身份备份更新时间',
    type: String,
    format: 'date-time',
    nullable: true,
  })
  creatorInfoBackupUpdatedAt?: Date | null;

  @ApiPropertyOptional({
    example: true,
    description: '是否已设置创作者身份信息',
  })
  hasSetupCreatorInfo?: boolean;

  @ApiPropertyOptional({ example: '2024-01-01T00:00:00.000Z', description: '创建时间' })
  createdAt?: Date;
}

/**
 * 认证响应
 */
export class AuthResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: '访问令牌 (JWT)'
  })
  accessToken: string;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: '刷新令牌 (UUID)'
  })
  refreshToken: string;

  @ApiProperty({ example: 604800, description: '访问令牌有效期（秒）' })
  expiresIn: number;

  @ApiProperty({ description: '用户信息' })
  user: UserInfoDto;
}

/**
 * 刷新令牌响应
 */
export class RefreshTokenResponseDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: '新的访问令牌'
  })
  accessToken: string;

  @ApiProperty({ example: 604800, description: '访问令牌有效期（秒）' })
  expiresIn: number;
}

/**
 * 发送验证码响应
 */
export class SendVerificationCodeResponseDto {
  @ApiProperty({ example: true, description: '是否成功' })
  success: boolean;

  @ApiPropertyOptional({
    example: '123456',
    description: '验证码（仅开发模式且启用 EMAIL_DEV_RETURN_CODE 时返回）'
  })
  code?: string;

  @ApiProperty({ example: '验证码已发送到您的邮箱', description: '提示信息' })
  message: string;
}

/**
 * 验证码验证响应
 */
export class VerifyCodeResponseDto {
  @ApiProperty({ example: true, description: '是否验证通过' })
  valid: boolean;

  @ApiProperty({ example: '验证成功', description: '提示信息' })
  message: string;
}

/**
 * 通用消息响应
 */
export class MessageResponseDto {
  @ApiProperty({ example: '操作成功', description: '提示消息' })
  message: string;
}

export class CreatorIdentityVaultStatusDto {
  @ApiProperty({
    example: true,
    description: '当前是否启用服务端加密备份策略；为 false 时仍可能存在历史备份',
  })
  enabled: boolean;

  @ApiProperty({
    example: 'server_encrypted',
    enum: ['local_only', 'server_encrypted'],
    description: '当前创作者身份保险箱保存策略',
  })
  storageMode: 'local_only' | 'server_encrypted';

  @ApiProperty({
    example: true,
    description: '服务端是否存在可恢复的加密备份',
  })
  hasBackup: boolean;

  @ApiPropertyOptional({
    example: 'app_cn_identity_v1',
    description: '前端定义的身份规范版本。当前阶段由前端负责维护和升级',
    type: String,
    nullable: true,
  })
  schemaVersion?: string | null;

  @ApiPropertyOptional({
    example: '0xabc123...',
    description: '前端生成的身份哈希，后端仅做保存和业务关联',
    type: String,
    nullable: true,
  })
  identityHash?: string | null;

  @ApiPropertyOptional({
    example: 'sha256:3b0d...',
    description: '前端生成的密文完整性校验值',
    type: String,
    nullable: true,
  })
  payloadChecksum?: string | null;

  @ApiPropertyOptional({
    example: '2026-03-30T00:00:00.000Z',
    description: '最近一次成功上传云端备份的时间',
    type: String,
    format: 'date-time',
    nullable: true,
  })
  updatedAt?: Date | null;
}

export class CreatorIdentityVaultRecoverDto extends CreatorIdentityVaultStatusDto {
  @ApiProperty({
    example: 'base64-or-armor-ciphertext',
    description:
      '前端加密后的保险箱密文。后端不解析其内部结构，仅用于恢复到新设备时返回给前端解密',
  })
  encryptedPayload: string;
}

/**
 * 音乐生成任务响应
 */
export class GeneratedMusicSummaryDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '音乐 ID' })
  id: string;

  @ApiProperty({ example: '我的心情音乐', description: '音乐标题' })
  title: string;

  @ApiProperty({ example: 'https://example.com/music.mp3', description: '音乐文件 URL' })
  audioUrl: string;

  @ApiProperty({ example: 180, description: '时长（秒）' })
  duration: number;

  @ApiPropertyOptional({
    example: '夜色慢慢落下\\n城市灯火亮起',
    description: '歌词',
    type: String,
    nullable: true,
  })
  lyrics?: string | null;

  @ApiPropertyOptional({
    example: 'uplifting dreamy cinematic instrumental with gentle piano and soft ambient textures',
    description: '真实下发给生成模型的最终 prompt（用于复盘和后续优化）',
    type: String,
    nullable: true,
  })
  generationPrompt?: string | null;

  @ApiPropertyOptional({
    example: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
    description: '情绪场景预设组合 ID',
    type: String,
    nullable: true,
  })
  moodSceneId?: string | null;

  @ApiPropertyOptional({ example: ['思念', '浪漫'], description: '标签列表' })
  tags?: string[];

  @ApiPropertyOptional({ example: 'romantic', description: '情绪类型（英文枚举）' })
  emotionType?: string;

  @ApiPropertyOptional({ example: '思念', description: '情绪标签（本地化）' })
  emotionLabel?: string | null;

  @ApiPropertyOptional({ example: 'cafe_restaurant', description: '场景预设（英文）' })
  scenePreset?: string;

  @ApiPropertyOptional({ example: '咖啡厅/餐厅', description: '场景标签（本地化）' })
  sceneLabel?: string;

  @ApiPropertyOptional({ example: 'pop', description: '音乐风格' })
  style?: string;

  @ApiPropertyOptional({
    example: { mood: 'midnight', tempo: 'slow' },
    description: '供前端展示的生成配置快照（可选）',
    type: Object,
  })
  generationConfig?: Record<string, unknown>;

  @ApiPropertyOptional({
    example: {
      themeId: 'emotion-romantic',
      primaryColor: '#EC4899',
      secondaryColor: '#F43F5E',
      gradientDirection: '135deg',
      particleType: 'default',
    },
    type: Object,
    description: '主题配置（可选）',
  })
  themeConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 'private', enum: ['private', 'shared', 'public'], description: '可见性' })
  visibility?: 'private' | 'shared' | 'public';

  @ApiPropertyOptional({ example: false, description: '是否已确权' })
  isCertified?: boolean;

  @ApiPropertyOptional({ example: 'CERT-2026-01-01', description: '版权证书 ID' })
  certificateId?: string;

  @ApiPropertyOptional({ example: 42, description: '共鸣数' })
  resonanceCount?: number;

  @ApiPropertyOptional({ example: 20, description: '收藏数' })
  favoriteCount?: number;

  @ApiPropertyOptional({ example: 30, description: '播放数' })
  playCount?: number;

  @ApiPropertyOptional({ example: false, description: '当前用户是否已共鸣' })
  isResonated?: boolean;

  @ApiPropertyOptional({ example: false, description: '当前用户是否已收藏' })
  isFavorited?: boolean;

  @ApiPropertyOptional({
    example: { id: 'u1', name: '音乐家', avatar: 'https://example.com/avatar.jpg' },
    type: Object,
    description: '创作者信息（可能返回）',
  })
  author?: Record<string, unknown>;

  @ApiPropertyOptional({ example: '2026-03-27T01:00:00.000Z', description: '创建时间' })
  createdAt?: string;

  @ApiPropertyOptional({ example: '2026-03-27T03:00:00.000Z', description: '发布时间（可选）' })
  publishedAt?: string;
}

export class MusicGenerationJobDto {
  @ApiPropertyOptional({ example: '550e8400-e29b-41d4-a716-446655440000', description: '任务 ID（查询任务状态时返回）' })
  id?: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '任务 ID' })
  jobId: string;

  @ApiProperty({ example: 'pending', enum: ['pending', 'processing', 'completed', 'failed'], description: '任务状态' })
  status: string;

  @ApiPropertyOptional({ example: '正在生成音乐...', description: '状态消息' })
  statusMessage?: string;

  @ApiPropertyOptional({ example: 'https://example.com/music.mp3', description: '生成的音乐 URL（完成后）' })
  musicUrl?: string;

  @ApiPropertyOptional({ example: 50, description: '进度百分比' })
  progress?: number;

  @ApiPropertyOptional({ example: '生成失败的错误信息', description: '错误信息（失败时）' })
  errorMessage?: string;

  @ApiPropertyOptional({
    type: Object,
    description: '生成完成后的音乐信息（成功时通常返回完整字段）',
  })
  music?: GeneratedMusicSummaryDto;

  @ApiPropertyOptional({ example: '2026-03-27T01:00:00.000Z', description: '创建时间' })
  createdAt?: Date;

  @ApiPropertyOptional({ example: '2026-03-27T01:02:00.000Z', description: '完成时间' })
  completedAt?: Date;
}

/**
 * 主题配置
 */
export class ThemeConfigDto {
  @ApiProperty({ example: 'default', description: '主题ID' })
  themeId: string;

  @ApiProperty({ example: 1, description: '主题版本' })
  themeVersion: number;

  @ApiPropertyOptional({ example: 12345, description: '确定性渲染种子' })
  visualSeed?: number;

  @ApiProperty({ example: '#FBBF24', description: '主色调' })
  primaryColor: string;

  @ApiProperty({ example: '#F97316', description: '次色调' })
  secondaryColor: string;

  @ApiProperty({ example: '135deg', description: '渐变方向' })
  gradientDirection: string;

  @ApiPropertyOptional({ example: 'default', description: '粒子类型' })
  particleType?: string;
}

/**
 * 情绪元数据
 */
export class EmotionMetadataDto {
  @ApiProperty({ example: 'happy', description: '情绪类型 (英文枚举)' })
  emotionType: string;

  @ApiProperty({ example: '快乐', description: '情绪标签 (本地化)' })
  emotionLabel: string;

  @ApiProperty({ description: '情绪主题配置' })
  themeConfig: ThemeConfigDto;
}

/**
 * 场景元数据
 */
export class SceneMetadataDto {
  @ApiProperty({ example: 'cafe_restaurant', description: '场景预设 (英文枚举)' })
  scenePreset: string;

  @ApiProperty({ example: '咖啡厅/餐厅', description: '场景标签 (本地化)' })
  sceneLabel: string;
}

export class PresetOptionDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '配置项 ID' })
  id: string;

  @ApiProperty({ example: 'ambient', description: '配置 code (英文稳定值)' })
  code: string;

  @ApiProperty({ example: 'Ambient', description: '当前语言下的展示名称' })
  label: string;

  @ApiProperty({ example: 1, description: '显示顺序' })
  order: number;

  @ApiProperty({ example: true, description: '是否启用' })
  enabled: boolean;

  @ApiPropertyOptional({ example: '☕', description: '可选图标/emoji' })
  icon?: string;

  @ApiPropertyOptional({
    example: { family: 'mood' },
    description: '扩展元数据',
  })
  metadata?: Record<string, unknown>;
}

export class PresetEmotionOptionDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '配置项 ID' })
  id: string;

  @ApiProperty({ example: 'happy', description: '情绪 code (英文稳定值)' })
  code: string;

  @ApiProperty({ example: 'Happy', description: '当前语言下的展示名称' })
  label: string;

  @ApiProperty({ example: 1, description: '显示顺序' })
  order: number;

  @ApiProperty({ example: true, description: '是否启用' })
  enabled: boolean;

  @ApiProperty({ description: '情绪主题配置' })
  themeConfig: ThemeConfigDto;
}

export class PresetSceneOptionDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '配置项 ID' })
  id: string;

  @ApiProperty({ example: 'cafe_restaurant', description: '场景 code (英文稳定值)' })
  code: string;

  @ApiProperty({ example: 'Cafe/Restaurant', description: '当前语言下的展示名称' })
  label: string;

  @ApiProperty({ example: 1, description: '显示顺序' })
  order: number;

  @ApiProperty({ example: true, description: '是否启用' })
  enabled: boolean;

  @ApiPropertyOptional({ example: '☕', description: '可选图标/emoji' })
  icon?: string;
}

export class MoodSceneDefaultsDto {
  @ApiPropertyOptional({ example: 'melancholy', description: '默认情绪 code' })
  emotionType?: string;

  @ApiPropertyOptional({ example: 'sleep', description: '默认场景 code' })
  scenePreset?: string;

  @ApiPropertyOptional({ example: 'ambient', description: '默认风格 code' })
  style?: string;

  @ApiPropertyOptional({ example: ['piano'], description: '默认乐器 code 列表' })
  instruments?: string[];

  @ApiPropertyOptional({ example: 'slow', description: '默认节奏 code' })
  tempo?: string;

  @ApiPropertyOptional({ example: 30, description: '默认时长（秒）' })
  duration?: number;

  @ApiPropertyOptional({ example: 'rainy', description: '默认天气 code' })
  weather?: string;

  @ApiPropertyOptional({ example: 'late_night', description: '默认时段 code' })
  timeOfDay?: string;

  @ApiPropertyOptional({ example: 'trying_to_sleep', description: '默认活动描述' })
  activity?: string;

  @ApiPropertyOptional({ example: 'bedroom', description: '默认地点描述' })
  location?: string;

  @ApiPropertyOptional({ example: 'zh', description: '默认歌词语言' })
  lyricLanguage?: 'zh' | 'en';
}

export class MoodSceneMetadataDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '预设 ID' })
  id: string;

  @ApiProperty({ example: 'midnight-insomnia', description: '预设稳定 code' })
  code: string;

  @ApiProperty({ example: '深夜失眠', description: '当前语言下的名称' })
  name: string;

  @ApiPropertyOptional({ example: '寂静深夜，思绪很多', description: '当前语言下的描述' })
  description?: string;

  @ApiPropertyOptional({ example: '🌙', description: 'emoji' })
  emoji?: string;

  @ApiProperty({ example: 1, description: '显示顺序' })
  order: number;

  @ApiProperty({ example: true, description: '是否启用' })
  enabled: boolean;

  @ApiProperty({ type: MoodSceneDefaultsDto, description: '前端可见的默认配置' })
  defaults: MoodSceneDefaultsDto;
}

/**
 * 音乐创作者信息
 */
export class MusicAuthorDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '用户 ID' })
  id: string;

  @ApiProperty({ example: '音乐达人', description: '用户名' })
  name: string;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg', description: '头像 URL' })
  avatar?: string;
}

export class VisibleGenerationConfigDto {
  @ApiPropertyOptional({ example: 'happy', description: '解析后的情绪 code' })
  emotionTag?: string;

  @ApiPropertyOptional({ example: 'cafe_restaurant', description: '解析后的场景 code' })
  scenePreset?: string;

  @ApiPropertyOptional({ example: 'ambient', description: '解析后的风格 code' })
  style?: string;

  @ApiPropertyOptional({ example: ['piano', 'strings'], description: '解析后的乐器列表' })
  instruments?: string[];

  @ApiPropertyOptional({ example: 'slow', description: '解析后的节奏 code' })
  tempo?: string;

  @ApiPropertyOptional({ example: 30, description: '解析后的时长（秒）' })
  duration?: number;

  @ApiPropertyOptional({ example: 'rainy', description: '天气上下文' })
  weather?: string;

  @ApiPropertyOptional({ example: 'late_night', description: '时段上下文' })
  timeOfDay?: string;

  @ApiPropertyOptional({ example: 'commuting_home', description: '活动上下文' })
  activity?: string;

  @ApiPropertyOptional({ example: 'subway', description: '位置上下文' })
  location?: string;

  @ApiPropertyOptional({ example: 'zh', enum: ['zh', 'en'], description: '歌词语言偏好' })
  lyricLanguage?: 'zh' | 'en';

  @ApiPropertyOptional({ example: '[instrumental]', description: '最终歌词或 vocalise 文本' })
  lyrics?: string;
}

/**
 * 音乐信息
 */
export class MusicInfoDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '音乐 ID' })
  id: string;

  @ApiProperty({ example: '我的心情音乐', description: '音乐标题' })
  title: string;

  @ApiPropertyOptional({ example: '一首表达快乐心情的音乐', description: '描述' })
  description?: string;

  @ApiPropertyOptional({
    example: '夜色慢慢落下\\n城市灯火亮起',
    description: '歌词',
    type: String,
    nullable: true,
  })
  lyrics?: string | null;

  @ApiPropertyOptional({
    example: 'uplifting dreamy cinematic instrumental with gentle piano and soft ambient textures',
    description: '真实下发给生成模型的最终 prompt（用于复盘和后续优化）',
    type: String,
    nullable: true,
  })
  generationPrompt?: string | null;

  @ApiPropertyOptional({ example: ['happy', 'piano'], description: '标签列表' })
  tags?: string[];

  @ApiPropertyOptional({ example: 'happy', description: '情绪类型 (英文枚举)' })
  emotionType?: string;

  @ApiPropertyOptional({ example: '快乐', description: '情绪标签 (本地化)' })
  emotionLabel?: string;

  @ApiPropertyOptional({ example: 'cafe_restaurant', description: '场景预设 (英文枚举)' })
  scenePreset?: string;

  @ApiPropertyOptional({ example: '咖啡厅/餐厅', description: '场景标签 (本地化)' })
  sceneLabel?: string;

  @ApiPropertyOptional({ example: 'pop', description: '音乐风格' })
  style?: string;

  @ApiPropertyOptional({
    example: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
    description: '情绪场景预设组合 ID',
    type: String,
    nullable: true,
  })
  moodSceneId?: string | null;

  @ApiPropertyOptional({
    type: VisibleGenerationConfigDto,
    description: '对前端公开的解析后生成配置，不包含后台隐藏 music params',
  })
  generationConfig?: VisibleGenerationConfigDto;

  @ApiPropertyOptional({
    type: Object,
    description: '后台调试用的 AI 原始输入快照，包含单次 LLM package 输入/输出以及最终 MiniMax prompt/lyrics',
    example: {
      llmPackageInput: {
        provider: 'zhipu',
        systemPrompt: 'You are a Grammy-winning lyricist and music producer...',
        userPrompt: 'Description: 请给我关于夏天的歌曲\nStyle: Pop\nMood: Happy\nTempo: Medium\nLanguage: Chinese',
      },
      llmPackageOutput: {
        prompts: 'synth-pop, bright, sunny, uplifting, 110 BPM',
        lyrics: '[verse]\n阳光洒在沙滩上\n海风轻轻吹过脸庞\n[chorus]\n夏天的风吹过每个角落',
      },
      minimaxFinalInput: {
        prompt: 'synth-pop, bright, sunny, uplifting, 110 BPM',
        lyrics: '[verse]\n阳光洒在沙滩上\n海风轻轻吹过脸庞\n[chorus]\n夏天的风吹过每个角落',
      },
    },
  })
  aiInputs?: Record<string, unknown> | null;

  @ApiProperty({ description: '主题配置' })
  themeConfig: ThemeConfigDto;

  @ApiProperty({ example: 180, description: '时长（秒）' })
  duration: number;

  @ApiProperty({ example: 'https://example.com/music.mp3', description: '音乐文件 URL' })
  audioUrl: string;

  @ApiProperty({ example: 'Public', enum: ['Private', 'Shared', 'Public'], description: '可见性' })
  visibility: string;

  @ApiProperty({ example: false, description: '是否已确权' })
  isCertified: boolean;

  @ApiPropertyOptional({ example: 'CERT-20240326-001', description: '版权证书 ID' })
  certificateId?: string;

  @ApiProperty({ example: 100, description: '共鸣数' })
  resonanceCount: number;

  @ApiProperty({ example: 50, description: '收藏数' })
  favoriteCount: number;

  @ApiProperty({ example: 20, description: '播放次数' })
  playCount: number;

  @ApiProperty({ example: true, description: '当前用户是否已共鸣；匿名访问固定为 false' })
  isResonated: boolean;

  @ApiProperty({ example: false, description: '当前用户是否已收藏；匿名访问固定为 false' })
  isFavorited: boolean;

  @ApiProperty({ description: '创作者信息' })
  author: MusicAuthorDto;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z', description: '创建时间' })
  createdAt: Date;

  @ApiPropertyOptional({ example: '2024-01-01T00:00:00.000Z', description: '发布时间' })
  publishedAt?: Date;
}

/**
 * 分享链接响应
 */
export class ShareLinkResponseDto {
  @ApiProperty({ example: 'abc123xyz', description: '分享令牌' })
  shareToken: string;

  @ApiProperty({ example: 'https://share.example.com/s/abc123xyz', description: '分享链接' })
  shareUrl: string;
}

export class PlayReportResponseDto {
  @ApiProperty({ example: '播放已记录', description: '提示消息' })
  message: string;

  @ApiProperty({ example: 21, description: '最新播放次数' })
  playCount: number;
}

export class DownloadUrlResponseDto {
  @ApiProperty({
    example: 'https://storage.example.com/audio/2026/04/25/example.mp3?X-Amz-Algorithm=AWS4-HMAC-SHA256...',
    description: '用于直接下载音乐文件的临时地址',
  })
  downloadUrl: string;
}

export class CopyrightClaimJobStatusDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440001', description: '任务 ID' })
  id: string;

  @ApiProperty({ example: '0xabc123...', description: '版权声明唯一标识 RUID' })
  ruid: string;

  @ApiProperty({ example: '0xdef456...', description: '资产唯一标识 AUID' })
  auid: string;

  @ApiProperty({ example: '0x7890ab...', description: '主体唯一标识 PUID' })
  puid: string;

  @ApiPropertyOptional({
    example: 'app_cn_identity_v1',
    description: '本次版权声明使用的 PUID schemaVersion；由保险箱或 prepare fallback 提供',
    type: String,
    nullable: true,
  })
  puidSchemaVersion?: string | null;

  @ApiPropertyOptional({ example: '0x1234...abcd', description: '版权声明签名地址' })
  claimantAddress?: string;

  @ApiPropertyOptional({ example: '0xabcd...1234', description: '版权发布签名地址' })
  publishAddress?: string;

  @ApiPropertyOptional({
    example: '0x1234...abcd',
    description: '旧字段，兼容历史前端；等同于 claimantAddress',
  })
  walletAddress?: string;

  @ApiProperty({
    example: 'claimed',
    enum: ['claim_requested', 'processing', 'claimed', 'anchored', 'failed'],
    description: '本地版权任务状态',
  })
  status: string;

  @ApiPropertyOptional({ example: '0xclaimtx...', description: '版权声明交易哈希' })
  claimTxHash?: string;

  @ApiPropertyOptional({ example: 'otsless', description: '声明 relay provider' })
  relayProvider?: string;

  @ApiPropertyOptional({ example: 'claim', description: '声明 relay 方法' })
  relayMethod?: string;

  @ApiPropertyOptional({ example: 'relay-job-123', description: '声明 relay 任务 ID' })
  relayJobId?: string;

  @ApiPropertyOptional({ example: 'confirmed', description: '声明 relay 状态' })
  relayStatus?: string;

  @ApiPropertyOptional({ example: 'broadcast_error', description: '声明 relay 错误码' })
  relayErrorCode?: string;

  @ApiPropertyOptional({ example: 'estimate gas reverted', description: '声明 relay 错误信息' })
  relayErrorMessage?: string;

  @ApiPropertyOptional({
    example: '2026-03-30T00:00:00.000Z',
    description: '声明 relay 最近同步时间',
    type: String,
    format: 'date-time',
  })
  relayLastSyncedAt?: Date;

  @ApiPropertyOptional({ example: '0xpublishtx...', description: '版权发布交易哈希' })
  publishTxHash?: string;

  @ApiPropertyOptional({ example: 'otsless', description: '发布 relay provider' })
  publishRelayProvider?: string;

  @ApiPropertyOptional({ example: 'relay-job-456', description: '发布 relay 任务 ID' })
  publishRelayJobId?: string;

  @ApiPropertyOptional({ example: 'processing', description: '发布 relay 状态' })
  publishRelayStatus?: string;

  @ApiPropertyOptional({ example: 'broadcast_error', description: '发布 relay 错误码' })
  publishRelayErrorCode?: string;

  @ApiPropertyOptional({ example: 'rpc timeout', description: '发布 relay 错误信息' })
  publishRelayErrorMessage?: string;

  @ApiPropertyOptional({
    example: '2026-03-30T00:05:00.000Z',
    description: '发布 relay 最近同步时间',
    type: String,
    format: 'date-time',
  })
  publishRelayLastSyncedAt?: Date;

  @ApiPropertyOptional({
    example: '2026-03-30T00:10:00.000Z',
    description: '版权发布时间',
    type: String,
    format: 'date-time',
  })
  publishedAt?: Date;

  @ApiPropertyOptional({ example: 'batch-001', description: 'OTS batch ID' })
  batchId?: string;

  @ApiPropertyOptional({ example: 'btc-tx-hash', description: '比特币锚定交易哈希' })
  btcTxHash?: string;

  @ApiPropertyOptional({ example: 888888, description: '比特币区块高度' })
  btcBlockHeight?: number;

  @ApiPropertyOptional({ example: 1711766400, description: '比特币时间戳' })
  btcTimestamp?: number;

  @ApiPropertyOptional({ example: 'EM-MNBYW9IG-F035D5D4', description: '版权证书 ID' })
  certificateId?: string;

  @ApiPropertyOptional({ example: '签名验证失败', description: '任务失败原因' })
  errorMessage?: string;

  @ApiProperty({ example: '2026-03-30T00:00:00.000Z', description: '创建时间', type: String, format: 'date-time' })
  createdAt: Date;

  @ApiPropertyOptional({ example: '2026-03-30T00:10:00.000Z', description: '完成时间', type: String, format: 'date-time' })
  completedAt?: Date;
}

/**
 * 用户公开信息
 */
export class UserPublicProfileDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '用户 ID' })
  id: string;

  @ApiProperty({ example: '张三', description: '用户名' })
  name: string;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg', description: '头像 URL' })
  avatar?: string;

  @ApiProperty({ example: 10, description: '创建的音乐数量' })
  musicCount: number;

  @ApiProperty({ example: 5, description: '认证数量' })
  certifiedCount: number;

  @ApiProperty({ example: 100, description: '粉丝数量' })
  followersCount: number;

  @ApiProperty({ example: 50, description: '关注数量' })
  followingCount: number;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z', description: '注册时间' })
  createdAt: Date;
}

/**
 * 关注用户信息
 */
export class FollowUserDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '用户 ID' })
  id: string;

  @ApiProperty({ example: '张三', description: '用户名' })
  name: string;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg', description: '头像 URL' })
  avatar?: string;

  @ApiProperty({ example: '2024-01-15T00:00:00.000Z', description: '关注时间' })
  followedAt: Date;
}

/**
 * 粉丝/关注列表响应
 */
export class FollowListResponseDto {
  @ApiProperty({ type: [FollowUserDto], description: '用户列表' })
  items: FollowUserDto[];

  @ApiProperty({ description: '分页信息' })
  pagination: PaginationMetaDto;
}

export class RecentResonatorDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000', description: '用户 ID' })
  id: string;

  @ApiProperty({ example: '张三', description: '用户名' })
  name: string;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg', description: '头像 URL' })
  avatar?: string;

  @ApiProperty({ example: '2026-04-02T12:00:00.000Z', description: '共鸣时间' })
  resonatedAt: Date;
}

export class RecentResonatorsResponseDto {
  @ApiProperty({ type: [RecentResonatorDto], description: '最近共鸣用户列表' })
  items: RecentResonatorDto[];
}

/**
 * 音乐列表响应
 */
export class MusicListResponseDto {
  @ApiProperty({ type: [MusicInfoDto], description: '音乐列表' })
  items: MusicInfoDto[];

  @ApiProperty({ description: '分页信息' })
  pagination: PaginationMetaDto;
}

/**
 * 情绪元数据列表响应
 */
export class EmotionMetadataListResponseDto {
  @ApiProperty({ example: 'en', enum: ['zh', 'en'], description: '响应语言' })
  locale: string;

  @ApiProperty({ type: [EmotionMetadataDto], description: '情绪选项列表' })
  items: EmotionMetadataDto[];
}

/**
 * 场景元数据列表响应
 */
export class SceneMetadataListResponseDto {
  @ApiProperty({ example: 'en', enum: ['zh', 'en'], description: '响应语言' })
  locale: string;

  @ApiProperty({ type: [SceneMetadataDto], description: '场景选项列表' })
  items: SceneMetadataDto[];
}

export class WeatherContextResponseDto {
  @ApiProperty({ example: 'weatherapi', description: '实际请求的天气提供商' })
  provider: string;

  @ApiProperty({ example: 'sunny', description: '预设化天气码（支持 sunny/rainy/cloudy/snowy）' })
  weatherCode: string;

  @ApiProperty({ example: '晴天', description: '天气展示文案' })
  weatherLabel: string;

  @ApiProperty({ example: '天气较晴朗，适合创作', description: '天气说明' })
  weatherDescription: string;

  @ApiProperty({ example: '☀️', description: '天气图标' })
  weatherIcon: string;

  @ApiProperty({
    example: '晚间',
    description: '时段码（morning/afternoon/evening/late_night）',
  })
  timeOfDayCode: string;

  @ApiProperty({ example: '黄昏', description: '时段展示文案' })
  timeOfDayLabel: string;

  @ApiProperty({ example: '深圳', description: '地理定位名称' })
  locationName: string;

  @ApiProperty({ example: 22.5431, description: '纬度' })
  latitude: number;

  @ApiProperty({ example: 114.0579, description: '经度' })
  longitude: number;

  @ApiProperty({
    example: 24.5,
    required: false,
    description: '温度（摄氏度）',
  })
  temperatureC?: number;

  @ApiProperty({
    example: true,
    description: '是否返回本地降级天气（外部源不可用时）',
  })
  isFallback: boolean;
}

export class PresetsMetadataResponseDto {
  @ApiProperty({ example: '1.0.0', description: '当前配置版本' })
  version: string;

  @ApiProperty({ example: '1.0.0', description: '最小支持的 App 版本' })
  minAppVersion: string;

  @ApiProperty({
    example: '2026-03-28T00:00:00.000Z',
    description: '配置最后更新时间',
  })
  lastUpdated: string;

  @ApiProperty({ example: 'en', enum: ['zh', 'en'], description: '响应语言' })
  locale: string;

  @ApiProperty({ type: [PresetEmotionOptionDto], description: '情绪配置列表' })
  emotions: PresetEmotionOptionDto[];

  @ApiProperty({ type: [PresetSceneOptionDto], description: '场景配置列表' })
  scenes: PresetSceneOptionDto[];

  @ApiProperty({ type: [PresetOptionDto], description: '风格配置列表' })
  styles: PresetOptionDto[];

  @ApiProperty({ type: [PresetOptionDto], description: '乐器配置列表' })
  instruments: PresetOptionDto[];

  @ApiProperty({ type: [PresetOptionDto], description: '节奏配置列表' })
  tempos: PresetOptionDto[];
}

export class MoodSceneMetadataListResponseDto {
  @ApiProperty({ example: '1.0.0', description: '当前配置版本' })
  version: string;

  @ApiProperty({ example: '1.0.0', description: '最小支持的 App 版本' })
  minAppVersion: string;

  @ApiProperty({
    example: '2026-03-28T00:00:00.000Z',
    description: '配置最后更新时间',
  })
  lastUpdated: string;

  @ApiProperty({ example: 'en', enum: ['zh', 'en'], description: '响应语言' })
  locale: string;

  @ApiProperty({ type: [MoodSceneMetadataDto], description: '预设组合场景列表' })
  items: MoodSceneMetadataDto[];
}
