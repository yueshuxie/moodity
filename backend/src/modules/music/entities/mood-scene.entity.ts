import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { MoodSceneLocale } from './mood-scene-locale.entity';

@Entity('mood_scenes')
@Index('UQ_mood_scenes_code', ['code'], { unique: true })
@Index('IDX_mood_scenes_enabled_order', ['enabled', 'displayOrder'])
export class MoodScene {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 64 })
  code: string;

  @Column({ default: true })
  enabled: boolean;

  @Column({ name: 'display_order', type: 'integer', default: 0 })
  displayOrder: number;

  @Column({ type: 'varchar', length: 16, nullable: true })
  emoji?: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  defaults: Record<string, unknown>;

  @Column({ name: 'music_params', type: 'jsonb', default: () => "'{}'::jsonb" })
  musicParams: Record<string, unknown>;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  metadata: Record<string, unknown>;

  @OneToMany(() => MoodSceneLocale, (locale) => locale.moodScene)
  locales: MoodSceneLocale[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

