// 灵感值系统数据模型和模拟数据

export interface CreditHistory {
  id: string;
  type: 'earn' | 'spend';
  amount: number;
  reason: string;
  timestamp: Date;
}

export interface UserTasks {
  dailyLogin: Date | null;
  referralCodeUsed: boolean;
  copyrightRegistered: boolean;
  firstShare: boolean;
}

export interface UserCredits {
  userId: string;
  totalCredits: number;
  usedToday: number;
  lastLoginDate: string;
  
  tasks: UserTasks;
  
  referralCode: string;
  referredBy: string | null;
  referredUsers: string[];
  
  creditHistory: CreditHistory[];
}

export interface ReferralCode {
  code: string;
  userId: string;
  usedBy: string[];
  createdAt: Date;
  expiresAt: Date;
}

// 生成推荐码
export function generateReferralCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 去掉易混淆的字符
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// 验证推荐码格式
export function isValidReferralCode(code: string): boolean {
  return /^[A-Z0-9]{8}$/.test(code);
}

// 模拟数据：当前用户的灵感值信息
export const mockUserCredits: UserCredits = {
  userId: 'current-user',
  totalCredits: 23,
  usedToday: 2,
  lastLoginDate: new Date().toISOString().split('T')[0],
  
  tasks: {
    dailyLogin: new Date(),
    referralCodeUsed: false,
    copyrightRegistered: true,
    firstShare: false,
  },
  
  referralCode: generateReferralCode(),
  referredBy: null,
  referredUsers: ['user-1', 'user-2', 'user-3'],
  
  creditHistory: [
    {
      id: '1',
      type: 'earn',
      amount: 5,
      reason: '新用户注册',
      timestamp: new Date('2026-03-20'),
    },
    {
      id: '2',
      type: 'earn',
      amount: 10,
      reason: '版权登记',
      timestamp: new Date('2026-03-21'),
    },
    {
      id: '3',
      type: 'earn',
      amount: 3,
      reason: '每日登录',
      timestamp: new Date('2026-03-25'),
    },
    {
      id: '4',
      type: 'spend',
      amount: -1,
      reason: '创作音乐',
      timestamp: new Date('2026-03-25'),
    },
    {
      id: '5',
      type: 'earn',
      amount: 15,
      reason: '邀请好友（3人）',
      timestamp: new Date('2026-03-24'),
    },
  ],
};

// 任务配置
export interface TaskConfig {
  id: string;
  title: string;
  reward: number;
  description: string;
  type: 'daily' | 'onetime' | 'unlimited';
  icon: string;
}

export const TASK_CONFIGS: TaskConfig[] = [
  {
    id: 'daily_login',
    title: '每日登录',
    reward: 3,
    description: '每天登录即可获得',
    type: 'daily',
    icon: '🌅',
  },
  {
    id: 'referral_code',
    title: '输入推荐码',
    reward: 15,
    description: '首次输入有效推荐码',
    type: 'onetime',
    icon: '🎁',
  },
  {
    id: 'copyright_register',
    title: '版权登记',
    reward: 10,
    description: '完成首次版权信息填写',
    type: 'onetime',
    icon: '🛡️',
  },
  {
    id: 'first_share',
    title: '首次分享',
    reward: 5,
    description: '分享音乐到发现广场',
    type: 'onetime',
    icon: '🌟',
  },
  {
    id: 'invite_friend',
    title: '邀请好友',
    reward: 5,
    description: '每邀请1人获得奖励',
    type: 'unlimited',
    icon: '👥',
  },
];

// 灵感值相关常量
export const CREDITS_CONFIG = {
  INITIAL_CREDITS: 5,           // 新用户初始灵感值
  DAILY_LOGIN_REWARD: 3,        // 每日登录奖励
  REFERRAL_CODE_REWARD: 15,     // 输入推荐码奖励
  COPYRIGHT_REGISTER_REWARD: 10,// 版权登记奖励
  FIRST_SHARE_REWARD: 5,        // 首次分享奖励
  INVITE_FRIEND_REWARD: 5,      // 邀请好友奖励
  CREATE_MUSIC_COST: 1,         // 创作音乐消耗
  DAILY_USAGE_LIMIT: 50,        // 每日消耗上限
};
