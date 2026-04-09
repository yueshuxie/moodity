import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PresetOptionCategory } from '../../../common/constants/preset.constants';
import { PresetOptionLocale } from './preset-option-locale.entity';

@Entity('preset_options')
@Index('IDX_preset_options_category_enabled_order', ['category', 'enabled', 'displayOrder'])
@Index('UQ_preset_options_category_code', ['category', 'code'], { unique: true })
export class PresetOption {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 30 })
  category: PresetOptionCategory;

  @Column({ type: 'varchar', length: 64 })
  code: string;

  @Column({ default: true })
  enabled: boolean;

  @Column({ name: 'display_order', type: 'integer', default: 0 })
  displayOrder: number;

  @Column({ type: 'varchar', length: 32, nullable: true })
  icon?: string | null;

  @Column({ name: 'theme_id', type: 'varchar', length: 64, nullable: true })
  themeId?: string | null;

  @Column({ name: 'theme_version', type: 'integer', nullable: true })
  themeVersion?: number | null;

  @Column({ name: 'primary_color', type: 'varchar', length: 16, nullable: true })
  primaryColor?: string | null;

  @Column({ name: 'secondary_color', type: 'varchar', length: 16, nullable: true })
  secondaryColor?: string | null;

  @Column({ name: 'gradient_direction', type: 'varchar', length: 16, nullable: true })
  gradientDirection?: string | null;

  @Column({ name: 'particle_type', type: 'varchar', length: 32, nullable: true })
  particleType?: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  metadata: Record<string, unknown>;

  @OneToMany(() => PresetOptionLocale, (locale) => locale.presetOption)
  locales: PresetOptionLocale[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

