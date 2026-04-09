import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  OneToMany,
  Index,
} from 'typeorm';
import { CreatorIdentityVault } from './creator-identity-vault.entity';
import { UserWalletBinding } from './user-wallet-binding.entity';
import { CreatorInfoStorageMode, UserRole } from './enums';

// 前向声明避免循环依赖
// import { Music } from '../../music/entities/music.entity';

// Re-export enums for backward compatibility
export { CreatorInfoStorageMode, UserRole } from './enums';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  @Index()
  email: string;

  @Column()
  passwordHash: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  avatar: string;

  @Column({ nullable: true })
  bio: string;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.USER,
  })
  role: UserRole;

  // 统计字段
  @Column({ default: 0 })
  musicCount: number;

  @Column({ default: 0 })
  certifiedCount: number;

  @Column({ default: 0 })
  favoriteCount: number;

  @Column({ default: 0 })
  followersCount: number;

  @Column({ default: 0 })
  followingCount: number;

  // 创作者信息
  @Column({
    type: 'enum',
    enum: CreatorInfoStorageMode,
    default: CreatorInfoStorageMode.LOCAL_ONLY,
  })
  creatorInfoStorageMode: CreatorInfoStorageMode;

  @Column({ type: 'timestamp', nullable: true })
  creatorInfoBackupUpdatedAt: Date | null;

  @Column({ default: false })
  hasSetupCreatorInfo: boolean;

  // 账号状态
  @Column({ default: true })
  isActive: boolean;

  // 钱包地址（冗余字段，方便查询）
  @Column({ type: 'varchar', nullable: true })
  walletAddress: string | null;

  @Column({ type: 'varchar', nullable: true })
  lastSigningWalletAddress: string | null;

  @Column({ type: 'varchar', nullable: true })
  lastSigningMethod: string | null;

  @Column({ type: 'varchar', nullable: true })
  lastSigningProviderName: string | null;

  @Column({ type: 'timestamp', nullable: true })
  lastSignedAt: Date | null;

  // 关联
  @OneToOne(() => CreatorIdentityVault, (vault) => vault.user)
  creatorIdentityVault: CreatorIdentityVault;

  @OneToOne(() => UserWalletBinding, (binding) => binding.user)
  walletBinding: UserWalletBinding;

  @OneToMany('Music', 'author')
  musics: any[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  lastLoginAt: Date | null;
}
