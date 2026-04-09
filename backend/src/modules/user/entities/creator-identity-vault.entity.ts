import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { CreatorInfoStorageMode } from './enums';

@Entity('creator_identity_vault')
export class CreatorIdentityVault {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  userId: string;

  @OneToOne(() => User, (user) => user.creatorIdentityVault)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({
    type: 'enum',
    enum: CreatorInfoStorageMode,
    default: CreatorInfoStorageMode.LOCAL_ONLY,
  })
  storageMode: CreatorInfoStorageMode;

  // 仅在 server_encrypted 模式下有值
  @Column({ type: 'text', nullable: true })
  encryptedPayload: string | null;

  // 前端定义的身份规范版本
  @Column({ type: 'varchar', nullable: true })
  schemaVersion: string | null;

  // 身份摘要（用于确权）
  @Column({ type: 'varchar', nullable: true })
  identityHash: string | null;

  // 密文完整性校验值（由前端生成）
  @Column({ type: 'varchar', nullable: true })
  payloadChecksum: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  deletedAt: Date | null;
}
