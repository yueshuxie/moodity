import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { Music } from '../../music/entities/music.entity';

export enum CopyrightClaimStatus {
  CLAIM_REQUESTED = 'claim_requested',
  PROCESSING = 'processing',
  CLAIMED = 'claimed',
  ANCHORED = 'anchored',
  FAILED = 'failed',
}

export enum CopyrightRelayProvider {
  LOCAL = 'local',
  OTSLESS = 'otsless',
}

export enum CopyrightRelayMethod {
  CLAIM = 'claim',
  PUBLISH = 'publish',
}

@Entity('copyright_claim_jobs')
export class CopyrightClaimJob {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  @Index()
  musicId: string;

  @OneToOne(() => Music)
  @JoinColumn({ name: 'musicId' })
  music: Music;

  @Column()
  @Index()
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;

  // 核心标识
  @Column({ unique: true })
  @Index()
  ruid: string;

  @Column()
  @Index()
  auid: string;

  @Column()
  @Index()
  puid: string;

  @Column({ type: 'varchar', nullable: true })
  puidSchemaVersion: string | null;

  // 钱包信息
  @Column()
  walletAddress: string;

  @Column({ type: 'varchar', nullable: true })
  claimantAddress: string | null;

  @Column({ type: 'varchar', nullable: true })
  publishAddress: string | null;

  // 任务状态
  @Column({
    type: 'enum',
    enum: CopyrightClaimStatus,
    default: CopyrightClaimStatus.CLAIM_REQUESTED,
  })
  status: CopyrightClaimStatus;

  // 链上信息
  @Column({ nullable: true })
  claimTxHash: string;

  @Column({ type: 'bigint', nullable: true })
  claimBlockNumber: number;

  @Column({ type: 'timestamp', nullable: true })
  claimTimestamp: Date;

  // 批次信息（OTS 锚定后写入）
  @Column({ nullable: true })
  batchId: string;

  @Column({ nullable: true })
  batchRoot: string;

  @Column({ type: 'jsonb', nullable: true })
  merkleProof: {
    leafIndex: number;
    path: string[];
    directions: boolean[];
  };

  // BTC 锚定信息
  @Column({ nullable: true })
  btcTxHash: string;

  @Column({ type: 'bigint', nullable: true })
  btcBlockHeight: number;

  @Column({ nullable: true })
  btcBlockHash: string;

  @Column({ type: 'bigint', nullable: true })
  btcTimestamp: number;

  @Column({ type: 'text', nullable: true })
  otsProof: string; // Base64 编码

  // 证书信息
  @Column({ nullable: true })
  certificateId: string;

  // 错误处理
  @Column({ nullable: true })
  errorMessage: string;

  @Column({ type: 'varchar', nullable: true })
  relayProvider: CopyrightRelayProvider | null;

  @Column({
    type: 'enum',
    enum: CopyrightRelayMethod,
    nullable: true,
  })
  relayMethod: CopyrightRelayMethod | null;

  @Column({ type: 'varchar', nullable: true })
  relayJobId: string | null;

  @Column({ type: 'varchar', nullable: true })
  relayStatus: string | null;

  @Column({ type: 'varchar', nullable: true })
  relayErrorCode: string | null;

  @Column({ type: 'varchar', nullable: true })
  relayErrorMessage: string | null;

  @Column({ type: 'timestamp', nullable: true })
  relayLastSyncedAt: Date | null;

  @Column({ type: 'varchar', nullable: true })
  publishRelayProvider: CopyrightRelayProvider | null;

  @Column({ type: 'varchar', nullable: true })
  publishRelayJobId: string | null;

  @Column({ type: 'varchar', nullable: true })
  publishRelayStatus: string | null;

  @Column({ type: 'varchar', nullable: true })
  publishRelayErrorCode: string | null;

  @Column({ type: 'varchar', nullable: true })
  publishRelayErrorMessage: string | null;

  @Column({ type: 'timestamp', nullable: true })
  publishRelayLastSyncedAt: Date | null;

  @Column({ type: 'varchar', nullable: true })
  publishTxHash: string | null;

  @Column({ type: 'timestamp', nullable: true })
  publishedAt: Date | null;

  @Column({ default: 0 })
  retryCount: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  completedAt: Date;
}
