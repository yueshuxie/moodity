import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { SupportedLocale } from '../../../common/constants/locale.constants';
import { PresetOption } from './preset-option.entity';

@Entity('preset_option_locales')
export class PresetOptionLocale {
  @PrimaryColumn({ name: 'preset_option_id', type: 'uuid' })
  presetOptionId: string;

  @PrimaryColumn({ type: 'varchar', length: 10 })
  locale: SupportedLocale;

  @Column({ type: 'varchar', length: 100 })
  label: string;

  @Column({ name: 'short_label', type: 'varchar', length: 50, nullable: true })
  shortLabel?: string | null;

  @Column({ type: 'text', nullable: true })
  description?: string | null;

  @ManyToOne(() => PresetOption, (presetOption) => presetOption.locales, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'preset_option_id' })
  presetOption: PresetOption;
}
