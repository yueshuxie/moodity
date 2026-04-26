import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  OneToMany,
} from 'typeorm';
import { EmotionType, ScenePreset } from '../../../common/constants/emotion.constants';

export enum MusicVisibility {
  PRIVATE = 'Private',
  SHARED = 'Shared',
  PUBLIC = 'Public',
}

export enum ModerationStatus {
  NORMAL = 'Normal',
  PENDING_REVIEW = 'PendingReview',
  BLOCKED = 'Blocked',
  REMOVED = 'Removed',
}

@Entity('musics')
export class Music {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  @Index()
  authorId: string;

  @ManyToOne('User', 'musics')
  @JoinColumn({ name: 'authorId' })
  author: any;

  @Column()
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'text', nullable: true })
  lyrics: string | null;

  @Column({ type: 'simple-array' })
  tags: string[];

  @Column()
  duration: number; // 秒

  // 音频文件
  @Column({ nullable: true })
  audioUrl: string;

  @Column({ nullable: true })
  cdnUrl: string;

  @Column({ nullable: true })
  storageKey: string;

  // 可见性控制
  @Column({
    type: 'enum',
    enum: MusicVisibility,
    default: MusicVisibility.PRIVATE,
  })
  visibility: MusicVisibility;

  @Column({
    type: 'enum',
    enum: ModerationStatus,
    default: ModerationStatus.NORMAL,
  })
  moderationStatus: ModerationStatus;

  // 社交数据
  @Column({ default: 0 })
  resonanceCount: number;

  @Column({ default: 0 })
  favoriteCount: number;

  @Column({ default: 0 })
  playCount: number;

  // === 生成意图 (结构化存储) ===

  // 情绪类型 (英文枚举)
  @Column({
    type: 'enum',
    enum: EmotionType,
    nullable: true,
  })
  @Index()
  emotionType: EmotionType;

  // 场景预设。使用 varchar 保留历史兼容，避免配置型场景调整时被数据库 enum 卡死。
  @Column({
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  @Index()
  scenePreset: ScenePreset;

  @Column({ name: 'mood_scene_id', type: 'uuid', nullable: true })
  @Index()
  moodSceneId: string | null;

  // 音乐风格
  @Column({ nullable: true })
  style: string;

  @Column({ name: 'resolved_config', type: 'jsonb', nullable: true })
  resolvedConfig: {
    emotionTag?: string;
    scenePreset?: string;
    style?: string;
    instruments?: string[];
    vocalStyle?: string;
    tempo?: string;
    duration?: number;
    bpm?: number;
    key?: string;
    mode?: 'major' | 'minor';
    energy?: number;
    complexity?: number;
    moodWeight?: number;
    lyrics?: string;
    weather?: string;
    timeOfDay?: string;
    activity?: string;
    location?: string;
    lyricLanguage?: 'zh' | 'en';
  } | null;

  // 主题配置 (替代 emotionColor)
  @Column({ nullable: true })
  themeId: string;

  @Column({ nullable: true })
  themeVersion: number;

  // 用于确定性渲染的随机种子
  @Column({ nullable: true })
  visualSeed: number;

  // 粒子配置
  @Column({ nullable: true })
  particleType: string;

  // === 以下字段保留用于向后兼容，后续可移除 ===
  @Column({ nullable: true })
  @Index()
  emotionTag: string; // 旧字段，保留用于迁移

  // 版权信息
  @Column({ default: false })
  isCertified: boolean;

  @Column({ type: 'varchar', nullable: true })
  claimantAddress: string | null;

  @Column({ type: 'varchar', nullable: true })
  publishAddress: string | null;

  @Column({ nullable: true })
  certificateId: string;

  @Column({ type: 'timestamp', nullable: true })
  publishedAt: Date;

  // AI 生成信息
  @Column({ nullable: true })
  generationJobId: string;

  @Column({ nullable: true })
  provider: string;

  @Column({ type: 'decimal', precision: 10, scale: 4, nullable: true })
  generationCost: number;

  @Column({ name: 'generation_prompt', type: 'text', nullable: true })
  generationPrompt?: string | null;

  // 关联
  @OneToMany('MusicVisibilityHistory', 'music')
  visibilityHistory: any[];

  @OneToMany('MusicShareLink', 'music')
  shareLinks: any[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
