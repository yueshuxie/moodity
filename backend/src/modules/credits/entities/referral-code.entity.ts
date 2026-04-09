import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('referral_codes')
export class ReferralCode {
  @PrimaryColumn({ length: 8 })
  code: string; // 推荐码

  @Column()
  userId: string; // 归属用户

  @Column('text', { array: true, default: '{}' })
  usedBy: string[]; // 使用该推荐码的用户ID列表

  @Column({ default: true })
  isActive: boolean; // 是否有效

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  expiresAt: Date; // 过期时间（30天后）
}
