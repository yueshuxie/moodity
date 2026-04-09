import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, EntityManager } from 'typeorm';
import { UserCredits, CreditTaskStatus } from './entities/user-credits.entity';
import { CreditHistory, CreditChangeType, CreditReason } from './entities/credit-history.entity';
import { ReferralCode } from './entities/referral-code.entity';
import {
  CreditRule,
  CreditRuleCode,
  DEFAULT_CREDIT_RULES,
} from './entities/credit-rule.entity';
import { RedisService } from '../../providers/redis.service';

interface MusicCreditSpendContext {
  generationJobId?: string;
  musicId?: string;
}

interface CopyrightRewardContext {
  musicId?: string;
  ruid?: string;
}

@Injectable()
export class CreditsService implements OnModuleInit {
  private readonly logger = new Logger(CreditsService.name);

  // 规则缓存
  private rulesCache: Map<string, CreditRule> = new Map();
  private rulesLoaded = false;

  constructor(
    @InjectRepository(UserCredits)
    private readonly userCreditsRepository: Repository<UserCredits>,
    @InjectRepository(CreditHistory)
    private readonly creditHistoryRepository: Repository<CreditHistory>,
    @InjectRepository(ReferralCode)
    private readonly referralCodeRepository: Repository<ReferralCode>,
    @InjectRepository(CreditRule)
    private readonly creditRuleRepository: Repository<CreditRule>,
    private readonly redisService: RedisService,
  ) {}

  /**
   * 模块初始化时加载规则
   */
  async onModuleInit() {
    await this.loadRules();
  }

  /**
   * 从数据库加载规则到缓存
   */
  private async loadRules(): Promise<void> {
    try {
      const rules = await this.creditRuleRepository.find({ where: { isActive: true } });

      if (rules.length === 0) {
        // 数据库中没有规则，初始化默认规则
        await this.initializeDefaultRules();
        this.rulesCache = new Map(
          DEFAULT_CREDIT_RULES.map((rule) => [rule.code!, rule as CreditRule]),
        );
      } else {
        this.rulesCache = new Map(rules.map((rule) => [rule.code, rule]));
      }

      this.rulesLoaded = true;
      this.logger.log(`Loaded ${this.rulesCache.size} credit rules`);
    } catch (error) {
      this.logger.error(`Failed to load credit rules: ${error.message}`);
      // 使用默认规则作为回退
      this.rulesCache = new Map(
        DEFAULT_CREDIT_RULES.map((rule) => [rule.code!, rule as CreditRule]),
      );
    }
  }

  /**
   * 初始化默认规则到数据库
   */
  private async initializeDefaultRules(): Promise<void> {
    const rules = DEFAULT_CREDIT_RULES.map((rule) =>
      this.creditRuleRepository.create(rule as CreditRule),
    );
    await this.creditRuleRepository.save(rules);
    this.logger.log('Initialized default credit rules');
  }

  /**
   * 获取规则值
   */
  private getRuleAmount(code: string): number {
    const rule = this.rulesCache.get(code);
    if (!rule) {
      this.logger.warn(`Rule not found: ${code}, using default`);
      const defaultRule = DEFAULT_CREDIT_RULES.find((r) => r.code === code);
      return defaultRule?.amount ?? 0;
    }
    return rule.amount;
  }

  /**
   * 重新加载规则（用于热更新）
   */
  async reloadRules(): Promise<void> {
    await this.loadRules();
  }

  /**
   * 获取所有规则（供前端 API 使用）
   */
  async getAllRules(): Promise<CreditRule[]> {
    if (!this.rulesLoaded) {
      await this.loadRules();
    }
    return Array.from(this.rulesCache.values());
  }

  /**
   * 初始化用户灵感值（注册时调用）
   * @param userId 用户ID
   * @param referralCode 推荐码（可选）
   * @param entityManager 事务管理器（可选，用于在事务中执行）
   */
  async initializeCredits(
    userId: string,
    referralCode?: string,
    entityManager?: EntityManager,
  ): Promise<UserCredits> {
    const registerBonus = this.getRuleAmount(CreditRuleCode.REGISTER_BONUS);
    const expiryDays = this.getRuleAmount(CreditRuleCode.REFERRAL_CODE_EXPIRY_DAYS);

    // 根据 entityManager 选择使用哪个 repository
    const userCreditsRepo = entityManager
      ? entityManager.getRepository(UserCredits)
      : this.userCreditsRepository;
    const referralCodeRepo = entityManager
      ? entityManager.getRepository(ReferralCode)
      : this.referralCodeRepository;
    const historyRepo = entityManager
      ? entityManager.getRepository(CreditHistory)
      : this.creditHistoryRepository;

    // 生成推荐码
    const myReferralCode = await this.generateReferralCode(referralCodeRepo);

    // 创建用户灵感值记录
    const userCredits = userCreditsRepo.create({
      userId,
      totalCredits: registerBonus,
      referralCode: myReferralCode,
      dailyLoginTask: CreditTaskStatus.NOT_STARTED,
      referralCodeUsedTask: CreditTaskStatus.NOT_STARTED,
      copyrightRegisteredTask: CreditTaskStatus.NOT_STARTED,
      firstShareTask: CreditTaskStatus.NOT_STARTED,
    });

    await userCreditsRepo.save(userCredits);

    // 创建推荐码记录
    const referralCodeEntity = referralCodeRepo.create({
      code: myReferralCode,
      userId,
      expiresAt: new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000),
    });
    await referralCodeRepo.save(referralCodeEntity);

    // 记录历史
    const history = historyRepo.create({
      userId,
      changeType: CreditChangeType.EARN,
      amount: registerBonus,
      reason: CreditReason.REGISTER_BONUS,
      description: '注册奖励',
    });
    await historyRepo.save(history);

    // 处理推荐码（注意：这里不传 entityManager，因为 processReferralCode 内部调用 applyReferralCode）
    if (referralCode) {
      try {
        await this.applyReferralCodeInternal({
          userId,
          code: referralCode,
          credits: userCredits,
          userCreditsRepo,
          referralCodeRepo,
          historyRepo,
        });
      } catch (error) {
        if (error instanceof BadRequestException) {
          this.logger.warn(
            `Failed to process referral code ${referralCode} for user ${userId}: ${error.message}`,
          );
        } else {
          throw error;
        }
      }
    }

    this.logger.log(`Initialized credits for user ${userId} with code ${myReferralCode}`);

    return userCredits;
  }

  /**
   * 获取用户灵感值信息
   */
  async getUserCredits(userId: string): Promise<UserCredits> {
    let credits = await this.userCreditsRepository.findOne({
      where: { userId },
    });

    if (!credits) {
      // 兼容未初始化的情况
      credits = await this.initializeCredits(userId);
    }

    // 检查是否需要重置每日数据
    if (this.resetDailyStateIfNeeded(credits)) {
      await this.userCreditsRepository.save(credits);
    }

    return credits;
  }

  async getReferralCodeByUserId(userId: string): Promise<string | null> {
    const referralCodeEntity = await this.referralCodeRepository.findOne({
      where: { userId, isActive: true },
      order: { createdAt: 'DESC' },
    });

    return referralCodeEntity?.code ?? null;
  }

  /**
   * 每日登录领取奖励
   */
  async claimDailyLoginReward(userId: string): Promise<{ credits: number; message: string }> {
    const reward = this.getRuleAmount(CreditRuleCode.DAILY_LOGIN);
    const credits = await this.getUserCredits(userId);
    const today = this.getTodayDate();

    if (credits.dailyLoginTask === CreditTaskStatus.COMPLETED) {
      return { credits: credits.totalCredits, message: '今日已领取' };
    }

    // 更新任务状态
    credits.dailyLoginTask = CreditTaskStatus.COMPLETED;
    credits.totalCredits += reward;
    credits.lastLoginDate = this.getTodayDate();
    await this.userCreditsRepository.save(credits);

    await this.addHistory(
      userId,
      CreditChangeType.EARN,
      reward,
      CreditReason.DAILY_LOGIN,
      `每日登录奖励（${today}）`,
    );

    return {
      credits: credits.totalCredits,
      message: `获得${reward}个灵感值`,
    };
  }

  /**
   * 获取我的推荐码
   */
  async getMyReferralCode(userId: string): Promise<{ code: string; expiresAt: Date }> {
    const credits = await this.getUserCredits(userId);

    if (!credits.referralCode) {
      throw new NotFoundException('推荐码不存在');
    }

    const referralEntity = await this.referralCodeRepository.findOne({
      where: { code: credits.referralCode },
    });

    return {
      code: credits.referralCode,
      expiresAt: referralEntity?.expiresAt || new Date(),
    };
  }

  /**
   * 输入推荐码
   */
  async applyReferralCode(
    userId: string,
    code: string,
    ipAddress?: string,
  ): Promise<{ credits: number; message: string }> {
    const ipLimit = this.getRuleAmount(CreditRuleCode.REFERRAL_PER_IP_LIMIT);
    const reward = this.getRuleAmount(CreditRuleCode.REFERRAL_NEW_USER);

    // IP 限制检查：每 IP 每天最多使用推荐码次数
    if (ipAddress && ipAddress !== 'unknown') {
      const today = new Date().toISOString().split('T')[0];
      const ipKey = `referral_ip_limit:${ipAddress}:${today}`;
      const ipCount = await this.redisService.incr(ipKey);

      // 第一次使用时设置过期时间（24小时）
      if (ipCount === 1) {
        await this.redisService.set(ipKey, String(ipCount), 86400);
      }

      if (ipCount > ipLimit) {
        throw new BadRequestException('该IP今日推荐次数已达上限，请明天再试');
      }
    }

    const credits = await this.getUserCredits(userId);
    await this.applyReferralCodeInternal({
      userId,
      code,
      credits,
      userCreditsRepo: this.userCreditsRepository,
      referralCodeRepo: this.referralCodeRepository,
      historyRepo: this.creditHistoryRepository,
    });

    return {
      credits: credits.totalCredits,
      message: `获得${reward}个灵感值`,
    };
  }

  /**
   * 处理推荐码（注册时调用）
   */
  private async processReferralCode(userId: string, code: string): Promise<void> {
    try {
      await this.applyReferralCode(userId, code);
    } catch (error) {
      this.logger.warn(`Failed to process referral code ${code} for user ${userId}: ${error.message}`);
    }
  }

  /**
   * 检查是否可以为创作消耗灵感值（不实际扣减）
   */
  async assertCanSpendForMusic(userId: string): Promise<void> {
    const cost = this.getRuleAmount(CreditRuleCode.CREATE_MUSIC);
    const maxDaily = this.getRuleAmount(CreditRuleCode.MAX_DAILY_SPEND);
    const credits = await this.getUserCredits(userId);

    if (credits.usedToday + cost > maxDaily) {
      throw new BadRequestException(
        `今日灵感值已用完，每天最多消耗${maxDaily}个灵感值`,
      );
    }

    if (credits.totalCredits < cost) {
      throw new BadRequestException('灵感值不足');
    }
  }

  /**
   * 消耗灵感值创建音乐
   */
  async spendCreditsForMusic(
    userId: string,
    context?: MusicCreditSpendContext,
    entityManager?: EntityManager,
  ): Promise<void> {
    const cost = this.getRuleAmount(CreditRuleCode.CREATE_MUSIC);
    const maxDaily = this.getRuleAmount(CreditRuleCode.MAX_DAILY_SPEND);
    const userCreditsRepo = entityManager
      ? entityManager.getRepository(UserCredits)
      : this.userCreditsRepository;
    const historyRepo = entityManager
      ? entityManager.getRepository(CreditHistory)
      : this.creditHistoryRepository;

    let credits = entityManager
      ? await userCreditsRepo
          .createQueryBuilder('credits')
          .setLock('pessimistic_write')
          .where('credits.userId = :userId', { userId })
          .getOne()
      : await this.getUserCredits(userId);

    if (!credits && entityManager) {
      await this.initializeCredits(userId, undefined, entityManager);
      credits = await userCreditsRepo
        .createQueryBuilder('credits')
        .setLock('pessimistic_write')
        .where('credits.userId = :userId', { userId })
        .getOne();
    }

    if (!credits) {
      throw new NotFoundException('用户灵感值记录不存在');
    }

    if (this.resetDailyStateIfNeeded(credits)) {
      await userCreditsRepo.save(credits);
    }

    if (credits.usedToday + cost > maxDaily) {
      throw new BadRequestException(
        `今日灵感值已用完，每天最多消耗${maxDaily}个灵感值`,
      );
    }

    if (credits.totalCredits < cost) {
      throw new BadRequestException('灵感值不足');
    }

    credits.totalCredits -= cost;
    credits.usedToday += cost;
    await userCreditsRepo.save(credits);

    await this.addHistory(
      userId,
      CreditChangeType.SPEND,
      cost,
      CreditReason.CREATE_MUSIC,
      this.buildMusicSpendDescription(context),
      undefined,
      historyRepo,
    );
  }

  /**
   * 奖励首次版权登记
   */
  async rewardCopyrightRegistration(
    userId: string,
    context?: CopyrightRewardContext,
  ): Promise<{ credits: number; message: string }> {
    const reward = this.getRuleAmount(CreditRuleCode.COPYRIGHT_REGISTRATION);
    const credits = await this.getUserCredits(userId);

    if (credits.copyrightRegisteredTask === CreditTaskStatus.COMPLETED) {
      return { credits: credits.totalCredits, message: '已完成版权登记任务' };
    }

    credits.copyrightRegisteredTask = CreditTaskStatus.COMPLETED;
    credits.totalCredits += reward;
    await this.userCreditsRepository.save(credits);

    await this.addHistory(
      userId,
      CreditChangeType.EARN,
      reward,
      CreditReason.COPYRIGHT_REGISTRATION,
      this.buildCopyrightRewardDescription(context),
    );

    return {
      credits: credits.totalCredits,
      message: `获得${reward}个灵感值`,
    };
  }

  /**
   * 奖励首次分享
   */
  async rewardFirstShare(userId: string): Promise<{ credits: number; message: string }> {
    const reward = this.getRuleAmount(CreditRuleCode.FIRST_SHARE);
    const credits = await this.getUserCredits(userId);

    if (credits.firstShareTask === CreditTaskStatus.COMPLETED) {
      return { credits: credits.totalCredits, message: '已完成分享任务' };
    }

    credits.firstShareTask = CreditTaskStatus.COMPLETED;
    credits.totalCredits += reward;
    await this.userCreditsRepository.save(credits);

    await this.addHistory(
      userId,
      CreditChangeType.EARN,
      reward,
      CreditReason.FIRST_SHARE,
      '首次分享奖励',
    );

    return {
      credits: credits.totalCredits,
      message: `获得${reward}个灵感值`,
    };
  }

  /**
   * 奖励推荐人（被推荐人首次创作后调用）
   */
  async rewardReferrer(userId: string): Promise<void> {
    const reward = this.getRuleAmount(CreditRuleCode.REFERRAL_REFERER);
    const credits = await this.getUserCredits(userId);

    if (!credits.referredBy) {
      return;
    }

    // 检查是否已经给推荐人发放过奖励
    const history = await this.creditHistoryRepository.findOne({
      where: {
        userId: credits.referredBy,
        reason: CreditReason.REFERRAL_REWARD,
        relatedUserId: userId,
      },
    });

    if (history) {
      return;
    }

    // 发放奖励给推荐人
    const refererCredits = await this.userCreditsRepository.findOne({
      where: { userId: credits.referredBy },
    });

    if (refererCredits) {
      refererCredits.totalCredits += reward;
      await this.userCreditsRepository.save(refererCredits);

      await this.addHistory(
        credits.referredBy,
        CreditChangeType.EARN,
        reward,
        CreditReason.REFERRAL_REWARD,
        '好友首次创作奖励',
        userId,
      );
    }
  }

  /**
   * 获取灵感值历史记录
   */
  async getCreditHistory(
    userId: string,
    page: number = 1,
    pageSize: number = 20,
  ): Promise<{ items: CreditHistory[]; total: number }> {
    const [items, total] = await this.creditHistoryRepository.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return { items, total };
  }

  /**
   * 获取任务列表
   */
  async getTasks(userId: string): Promise<any[]> {
    const credits = await this.getUserCredits(userId);
    const rules = await this.getAllRules();

    // 创建规则查找映射
    const ruleMap = new Map(rules.map((r) => [r.code, r]));

    const getRuleInfo = (code: string) => {
      const rule = ruleMap.get(code);
      return {
        reward: rule?.amount ?? 0,
        description: rule?.description ?? '',
      };
    };

    return [
      {
        id: 'daily_login',
        code: CreditRuleCode.DAILY_LOGIN,
        name: '每日登录',
        ...getRuleInfo(CreditRuleCode.DAILY_LOGIN),
        completed: credits.dailyLoginTask === CreditTaskStatus.COMPLETED,
        canClaim: credits.dailyLoginTask !== CreditTaskStatus.COMPLETED,
      },
      {
        id: 'referral_code',
        code: CreditRuleCode.REFERRAL_NEW_USER,
        name: '输入推荐码',
        ...getRuleInfo(CreditRuleCode.REFERRAL_NEW_USER),
        completed: credits.referralCodeUsedTask === CreditTaskStatus.COMPLETED,
        canClaim: false,
      },
      {
        id: 'copyright_registration',
        code: CreditRuleCode.COPYRIGHT_REGISTRATION,
        name: '版权登记',
        ...getRuleInfo(CreditRuleCode.COPYRIGHT_REGISTRATION),
        completed: credits.copyrightRegisteredTask === CreditTaskStatus.COMPLETED,
        canClaim: credits.copyrightRegisteredTask !== CreditTaskStatus.COMPLETED,
      },
      {
        id: 'first_share',
        code: CreditRuleCode.FIRST_SHARE,
        name: '首次分享',
        ...getRuleInfo(CreditRuleCode.FIRST_SHARE),
        completed: credits.firstShareTask === CreditTaskStatus.COMPLETED,
        canClaim: credits.firstShareTask !== CreditTaskStatus.COMPLETED,
      },
    ];
  }

  /**
   * 获取推荐统计
   */
  async getReferralStats(userId: string): Promise<{
    referralCode: string;
    totalInvited: number;
    totalEarned: number;
    inviteeReward: number;
    inviterReward: number;
  }> {
    const credits = await this.getUserCredits(userId);

    const earnedHistory = await this.creditHistoryRepository.find({
      where: {
        userId,
        reason: CreditReason.REFERRAL_REWARD,
      },
    });

    const totalEarned = earnedHistory.reduce((sum, h) => sum + h.amount, 0);

    return {
      referralCode: credits.referralCode,
      totalInvited: credits.referredUsers.length,
      totalEarned,
      inviteeReward: this.getRuleAmount(CreditRuleCode.REFERRAL_NEW_USER),
      inviterReward: this.getRuleAmount(CreditRuleCode.REFERRAL_REFERER),
    };
  }

  /**
   * 添加历史记录
   */
  private async addHistory(
    userId: string,
    changeType: CreditChangeType,
    amount: number,
    reason: CreditReason,
    description?: string,
    relatedUserId?: string,
    historyRepo: Repository<CreditHistory> = this.creditHistoryRepository,
  ): Promise<void> {
    const history = historyRepo.create({
      userId,
      changeType,
      amount,
      reason,
      description,
      relatedUserId,
    });
    await historyRepo.save(history);
  }

  private async applyReferralCodeInternal(params: {
    userId: string;
    code: string;
    credits: UserCredits;
    userCreditsRepo: Repository<UserCredits>;
    referralCodeRepo: Repository<ReferralCode>;
    historyRepo: Repository<CreditHistory>;
  }): Promise<void> {
    const { userId, code, credits, userCreditsRepo, referralCodeRepo, historyRepo } = params;
    const reward = this.getRuleAmount(CreditRuleCode.REFERRAL_NEW_USER);

    if (credits.referralCodeUsedTask === CreditTaskStatus.COMPLETED) {
      throw new BadRequestException('已使用过推荐码');
    }

    if (credits.referralCode === code) {
      throw new BadRequestException('不能使用自己的推荐码');
    }

    const referralEntity = await referralCodeRepo.findOne({
      where: { code, isActive: true },
    });

    if (!referralEntity) {
      throw new BadRequestException('推荐码无效');
    }

    if (referralEntity.expiresAt && new Date() > referralEntity.expiresAt) {
      throw new BadRequestException('推荐码已过期');
    }

    credits.referredBy = referralEntity.userId;
    credits.referralCodeUsedTask = CreditTaskStatus.COMPLETED;
    credits.totalCredits += reward;
    await userCreditsRepo.save(credits);

    const usedBy = Array.isArray(referralEntity.usedBy) ? referralEntity.usedBy : [];
    if (!usedBy.includes(userId)) {
      referralEntity.usedBy = [...usedBy, userId];
      await referralCodeRepo.save(referralEntity);
    }

    await this.addHistory(
      userId,
      CreditChangeType.EARN,
      reward,
      CreditReason.REFERRAL_REWARD_FROM_FRIEND,
      '使用推荐码奖励',
      referralEntity.userId,
      historyRepo,
    );

    const refererCredits = await userCreditsRepo.findOne({
      where: { userId: referralEntity.userId },
    });

    if (refererCredits) {
      const referredUsers = Array.isArray(refererCredits.referredUsers)
        ? refererCredits.referredUsers
        : [];
      if (!referredUsers.includes(userId)) {
        refererCredits.referredUsers = [...referredUsers, userId];
        await userCreditsRepo.save(refererCredits);
      }
    }
  }

  /**
   * 生成8位推荐码（带查重）
   * @param referralCodeRepo 推荐码仓库（可选，用于事务）
   */
  private async generateReferralCode(referralCodeRepo?: Repository<ReferralCode>): Promise<string> {
    const repo = referralCodeRepo || this.referralCodeRepository;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const maxRetries = 10;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      let code = '';
      for (let i = 0; i < 8; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }

      // 检查是否已存在
      const existing = await repo.findOne({
        where: { code },
      });

      if (!existing) {
        return code;
      }

      this.logger.warn(`Referral code collision: ${code}, retry ${attempt + 1}`);
    }

    throw new Error('Failed to generate unique referral code after max retries');
  }

  private resetDailyStateIfNeeded(credits: UserCredits): boolean {
    const today = this.getTodayDate();
    if (credits.lastLoginDate !== today) {
      credits.usedToday = 0;
      credits.dailyLoginTask = CreditTaskStatus.NOT_STARTED;
      credits.lastLoginDate = today;
      return true;
    }

    return false;
  }

  private buildMusicSpendDescription(context?: MusicCreditSpendContext): string {
    const segments = ['创建音乐消耗'];

    if (context?.generationJobId) {
      segments.push(`job=${context.generationJobId}`);
    }

    if (context?.musicId) {
      segments.push(`music=${context.musicId}`);
    }

    return segments.join(' | ');
  }

  private buildCopyrightRewardDescription(context?: CopyrightRewardContext): string {
    const segments = ['版权登记奖励'];

    if (context?.musicId) {
      segments.push(`music=${context.musicId}`);
    }

    if (context?.ruid) {
      segments.push(`ruid=${context.ruid}`);
    }

    return segments.join(' | ');
  }

  /**
   * 获取今天的日期字符串
   */
  private getTodayDate(): string {
    return new Date().toISOString().split('T')[0];
  }
}
