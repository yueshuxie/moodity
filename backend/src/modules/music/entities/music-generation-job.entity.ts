import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { Music } from './music.entity';
import { MusicGenerationAIInputs } from '../../../providers/music-provider.interface';

export enum GenerationJobStatus {
  QUEUED = 'queued',
  GENERATING = 'generating',
  UPLOADING = 'uploading',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
}

@Entity('music_generation_jobs')
export class MusicGenerationJob {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  @Index()
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ nullable: true })
  musicId: string;

  @OneToOne(() => Music, (music) => music.generationJobId)
  @JoinColumn({ name: 'musicId' })
  music: Music;

  @Column({
    type: 'enum',
    enum: GenerationJobStatus,
    default: GenerationJobStatus.QUEUED,
  })
  status: GenerationJobStatus;

  // 输入参数
  @Column({ type: 'text' })
  prompt: string;

  @Column({ nullable: true })
  emotionTag: string;

  @Column({ nullable: true })
  scenePreset: string;

  @Column({ name: 'mood_scene_id', type: 'uuid', nullable: true })
  @Index()
  moodSceneId: string | null;

  @Column({ type: 'jsonb', nullable: true })
  advancedConfig: {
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
  };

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

  // Provider 信息
  @Column({ nullable: true })
  provider: string;

  @Column({ type: 'jsonb', nullable: true })
  providerResponse: any;

  @Column({ type: 'text', nullable: true })
  generationPrompt?: string | null;

  @Column({ name: 'ai_inputs', type: 'jsonb', nullable: true })
  aiInputs?: MusicGenerationAIInputs | null;

  // 成本与时间
  @Column({ type: 'decimal', precision: 10, scale: 4, nullable: true })
  cost: number;

  @Column({ type: 'int', nullable: true })
  durationMs: number;

  // 错误信息
  @Column({ nullable: true })
  errorMessage: string;

  @Column({ default: 0 })
  retryCount: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  startedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  completedAt: Date;
}
