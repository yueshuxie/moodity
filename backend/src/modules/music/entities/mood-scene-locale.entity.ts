import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { SupportedLocale } from '../../../common/constants/locale.constants';
import { MoodScene } from './mood-scene.entity';

@Entity('mood_scene_locales')
export class MoodSceneLocale {
  @PrimaryColumn({ name: 'mood_scene_id', type: 'uuid' })
  moodSceneId: string;

  @PrimaryColumn({ type: 'varchar', length: 10 })
  locale: SupportedLocale;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @ManyToOne(() => MoodScene, (moodScene) => moodScene.locales, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'mood_scene_id' })
  moodScene: MoodScene;
}

