import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Music, MusicVisibility } from './music.entity';

export enum OperatorType {
  USER = 'user',
  ADMIN = 'admin',
  SYSTEM = 'system',
}

@Entity('music_visibility_history')
export class MusicVisibilityHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  @Index()
  musicId: string;

  @ManyToOne(() => Music, (music) => music.visibilityHistory)
  @JoinColumn({ name: 'musicId' })
  music: Music;

  @Column({
    type: 'enum',
    enum: MusicVisibility,
  })
  fromStatus: MusicVisibility;

  @Column({
    type: 'enum',
    enum: MusicVisibility,
  })
  toStatus: MusicVisibility;

  @Column()
  changedBy: string;

  @Column({
    type: 'enum',
    enum: OperatorType,
    default: OperatorType.USER,
  })
  operatorType: OperatorType;

  @Column({ nullable: true })
  reason: string;

  @CreateDateColumn()
  changedAt: Date;
}
