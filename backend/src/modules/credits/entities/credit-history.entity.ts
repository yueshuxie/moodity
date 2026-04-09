import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { UserCredits } from './user-credits.entity';

export enum CreditChangeType {
  EARN = 'earn',
  SPEND = 'spend',
}

export enum CreditReason {
  // 获得
  REGISTER_BONUS = 'register_bonus', // 注册奖励
  DAILY_LOGIN = 'daily_login', // 每日登录
  REFERRAL_REWARD = 'referral_reward', // 推荐奖励
  REFERRAL_REWARD_FROM_FRIEND = 'referral_reward_from_friend', // 被推荐奖励
  COPYRIGHT_REGISTRATION = 'copyright_registration', // 版权登记奖励
  FIRST_SHARE = 'first_share', // 首次分享奖励
  // 消耗
  CREATE_MUSIC = 'create_music', // 创建音乐
}

@Entity('credit_history')
export class CreditHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  userId: string;

  @Column({
    type: 'enum',
    enum: CreditChangeType,
  })
  changeType: CreditChangeType;

  @Column()
  amount: number; // 变动数量

  @Column({
    type: 'enum',
    enum: CreditReason,
  })
  reason: CreditReason;

  @Column({ nullable: true })
  description: string; // 描述，如"被用户XXX推荐"

  @Column({ nullable: true })
  relatedUserId: string; // 关联用户ID（如推荐人/被推荐人）

  @ManyToOne(() => UserCredits, (userCredits) => userCredits.creditHistory)
  @JoinColumn({ name: 'userId' })
  userCredits: UserCredits;

  @CreateDateColumn()
  createdAt: Date;
}
