import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { CreditHistory } from './credit-history.entity';

export enum CreditTaskStatus {
  NOT_STARTED = 'not_started',
  COMPLETED = 'completed',
}

@Entity('user_credits')
export class UserCredits {
  @PrimaryColumn()
  userId: string;

  @Column({ default: 0 })
  totalCredits: number; // 总灵感值

  @Column({ default: 0 })
  usedToday: number; // 今日已消耗

  @Column({ type: 'date', nullable: true })
  lastLoginDate: string; // 最后登录日期（YYYY-MM-DD，用于每日任务）

  // 任务完成状态
  @Column({
    type: 'enum',
    enum: CreditTaskStatus,
    default: CreditTaskStatus.NOT_STARTED,
  })
  dailyLoginTask: CreditTaskStatus; // 每日登录任务

  @Column({
    type: 'enum',
    enum: CreditTaskStatus,
    default: CreditTaskStatus.NOT_STARTED,
  })
  referralCodeUsedTask: CreditTaskStatus; // 使用推荐码任务

  @Column({
    type: 'enum',
    enum: CreditTaskStatus,
    default: CreditTaskStatus.NOT_STARTED,
  })
  copyrightRegisteredTask: CreditTaskStatus; // 版权登记任务

  @Column({
    type: 'enum',
    enum: CreditTaskStatus,
    default: CreditTaskStatus.NOT_STARTED,
  })
  firstShareTask: CreditTaskStatus; // 首次分享任务

  // 推荐相关
  @Column({ nullable: true })
  referralCode: string; // 我的推荐码（8位）

  @Column({ nullable: true })
  referredBy: string; // 推荐人用户ID

  @Column('text', { array: true, default: '{}' })
  referredUsers: string[]; // 我推荐的用户ID列表

  // 关联
  @OneToMany(() => CreditHistory, (history) => history.userCredits)
  creditHistory: CreditHistory[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
