import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { Music } from '../../music/entities/music.entity';

@Entity('music_resonances')
@Unique(['userId', 'musicId'])
export class MusicResonance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  @Index()
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  @Index()
  musicId: string;

  @ManyToOne(() => Music)
  @JoinColumn({ name: 'musicId' })
  music: Music;

  @CreateDateColumn()
  createdAt: Date;
}
