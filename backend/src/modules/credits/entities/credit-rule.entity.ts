import {
  Entity,
  PrimaryColumn,
  Column,
  UpdateDateColumn,
} from 'typeorm';

export type CreditRuleType = 'reward' | 'spend' | 'limit';

/**
 * 灵感值规则配置
 * 存储各类奖励、消耗和限制的配置值
 */
@Entity('credit_rules')
export class CreditRule {
  @PrimaryColumn({ length: 50 })
  code: string; // 规则代码：register_bonus, daily_login 等

  @Column({ length: 100 })
  name: string; // 显示名称：注册奖励、每日登录

  @Column({ type: 'text', nullable: true })
  description: string; // 描述文案（前端展示用）

  @Column()
  amount: number; // 奖励/消耗数值

  @Column({
    type: 'enum',
    enum: ['reward', 'spend', 'limit'],
    default: 'reward',
  })
  type: CreditRuleType; // 规则类型

  @Column({ default: true })
  isActive: boolean; // 是否启用

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>; // 扩展字段

  @UpdateDateColumn()
  updatedAt: Date;
}

// 规则代码常量
export const CreditRuleCode = {
  // 奖励类
  REGISTER_BONUS: 'register_bonus',
  DAILY_LOGIN: 'daily_login',
  REFERRAL_NEW_USER: 'referral_new_user',
  REFERRAL_REFERER: 'referral_referer',
  COPYRIGHT_REGISTRATION: 'copyright_registration',
  FIRST_SHARE: 'first_share',

  // 消耗类
  CREATE_MUSIC: 'create_music',

  // 限制类
  MAX_DAILY_SPEND: 'max_daily_spend',
  REFERRAL_CODE_EXPIRY_DAYS: 'referral_code_expiry_days',
  REFERRAL_PER_IP_LIMIT: 'referral_per_ip_limit',
} as const;

// 默认规则配置（用于数据库初始化）
export const DEFAULT_CREDIT_RULES: Partial<CreditRule>[] = [
  // 奖励类
  {
    code: CreditRuleCode.REGISTER_BONUS,
    name: '注册奖励',
    description: '新用户注册获得的灵感值',
    amount: 5,
    type: 'reward',
  },
  {
    code: CreditRuleCode.DAILY_LOGIN,
    name: '每日登录',
    description: '每天首次登录领取的灵感值',
    amount: 3,
    type: 'reward',
  },
  {
    code: CreditRuleCode.REFERRAL_NEW_USER,
    name: '使用推荐码',
    description: '新用户使用推荐码获得的灵感值',
    amount: 10,
    type: 'reward',
  },
  {
    code: CreditRuleCode.REFERRAL_REFERER,
    name: '推荐人奖励',
    description: '被推荐人首次创作后推荐人获得的灵感值',
    amount: 5,
    type: 'reward',
  },
  {
    code: CreditRuleCode.COPYRIGHT_REGISTRATION,
    name: '版权登记',
    description: '首次完成版权登记获得的灵感值',
    amount: 10,
    type: 'reward',
  },
  {
    code: CreditRuleCode.FIRST_SHARE,
    name: '首次分享',
    description: '首次分享音乐到发现广场获得的灵感值',
    amount: 5,
    type: 'reward',
  },

  // 消耗类
  {
    code: CreditRuleCode.CREATE_MUSIC,
    name: '创建音乐',
    description: '每次生成音乐消耗的灵感值',
    amount: 1,
    type: 'spend',
  },

  // 限制类
  {
    code: CreditRuleCode.MAX_DAILY_SPEND,
    name: '每日消耗上限',
    description: '每天最多可消耗的灵感值',
    amount: 30,
    type: 'limit',
  },
  {
    code: CreditRuleCode.REFERRAL_CODE_EXPIRY_DAYS,
    name: '推荐码有效期',
    description: '推荐码有效天数',
    amount: 30,
    type: 'limit',
  },
  {
    code: CreditRuleCode.REFERRAL_PER_IP_LIMIT,
    name: '每IP推荐限制',
    description: '每个IP每天最多使用推荐码次数',
    amount: 3,
    type: 'limit',
  },
];
