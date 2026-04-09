import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity('config_manifests')
export class ConfigManifest {
  @PrimaryColumn({ type: 'varchar', length: 50 })
  scope: string;

  @Column({ type: 'varchar', length: 50 })
  version: string;

  @Column({ type: 'varchar', length: 20, default: '1.0.0' })
  minAppVersion: string;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}

