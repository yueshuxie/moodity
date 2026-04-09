import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Music } from './music.entity';

@Entity('music_share_links')
export class MusicShareLink {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  @Index()
  musicId: string;

  @ManyToOne(() => Music, (music) => music.shareLinks)
  @JoinColumn({ name: 'musicId' })
  music: Music;

  @Column()
  shareTokenHash: string;

  @Column()
  createdBy: string;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  revokedAt: Date;

  @Column({ default: true })
  sourceStatsEnabled: boolean;

  @Column({ default: 0 })
  accessCount: number;
}
