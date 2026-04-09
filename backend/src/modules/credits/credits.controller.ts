import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../../common/guards/rate-limit.guard';
import { Public } from '../../common/decorators/public.decorator';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { CreditsService } from './credits.service';
import { ApplyReferralCodeDto, GetCreditsDto } from './dto/credits.dto';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';

@ApiTags('灵感值')
@Controller('credits')
@ApiBearerAuth()
export class CreditsController {
  constructor(private readonly creditsService: CreditsService) {}

  @Get('rules')
  @Public()
  @ApiOperation({
    summary: '获取灵感值规则配置',
    description: '获取所有奖励、消耗和限制规则的配置信息，前端可用于展示和业务逻辑判断。',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      rules: [
        { code: 'register_bonus', name: '注册奖励', amount: 5, type: 'reward', description: '新用户注册获得的灵感值' },
        { code: 'daily_login', name: '每日登录', amount: 3, type: 'reward', description: '每天首次登录领取的灵感值' },
        { code: 'referral_new_user', name: '使用推荐码', amount: 10, type: 'reward', description: '新用户使用推荐码获得的灵感值' },
        { code: 'create_music', name: '创建音乐', amount: 1, type: 'spend', description: '每次生成音乐消耗的灵感值' },
        { code: 'max_daily_spend', name: '每日消耗上限', amount: 30, type: 'limit', description: '每天最多可消耗的灵感值' },
      ],
    },
  })
  async getRules() {
    const rules = await this.creditsService.getAllRules();

    // 按类型分组返回
    const rewards = rules.filter((r) => r.type === 'reward');
    const spends = rules.filter((r) => r.type === 'spend');
    const limits = rules.filter((r) => r.type === 'limit');

    return {
      rules: rules.map((r) => ({
        code: r.code,
        name: r.name,
        amount: r.amount,
        type: r.type,
        description: r.description,
        isActive: r.isActive,
        updatedAt: r.updatedAt,
      })),
      grouped: {
        rewards: rewards.map((r) => ({ code: r.code, name: r.name, amount: r.amount, description: r.description })),
        spends: spends.map((r) => ({ code: r.code, name: r.name, amount: r.amount, description: r.description })),
        limits: limits.reduce((acc, r) => {
          acc[r.code] = r.amount;
          return acc;
        }, {} as Record<string, number>),
      },
    };
  }

  @Get()
  @ApiOperation({
    summary: '获取当前灵感值和任务状态',
    description: '获取当前用户的灵感值余额、今日已消耗、任务完成状态等信息。',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      userId: '550e8400-e29b-41d4-a716-446655440000',
      totalCredits: 23,
      usedToday: 3,
      lastLoginDate: '2026-03-25',
      dailyLoginTask: 'not_started',
      referralCodeUsedTask: 'completed',
      copyrightRegisteredTask: 'not_started',
      firstShareTask: 'completed',
      referralCode: 'MU2K9X7P',
      referredBy: null,
      referredUsers: ['660e8400-e29b-41d4-a716-446655440001'],
    },
  })
  async getCredits(@CurrentUser() user: CurrentUserData) {
    const credits = await this.creditsService.getUserCredits(user.id);
    const referredByCode = credits.referredBy
      ? await this.creditsService.getReferralCodeByUserId(credits.referredBy)
      : null;

    return {
      ...credits,
      referredByCode,
    };
  }

  @Get('my-code')
  @ApiOperation({
    summary: '获取我的推荐码',
    description: '获取当前用户的推荐码和过期时间。',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      code: 'MU2K9X7P',
      expiresAt: '2026-04-24T00:00:00.000Z',
    },
  })
  @ApiResponse({
    status: 404,
    description: '推荐码不存在',
  })
  async getMyReferralCode(@CurrentUser() user: CurrentUserData) {
    return this.creditsService.getMyReferralCode(user.id);
  }

  @Post('apply-code')
  @HttpCode(HttpStatus.OK)
  @RateLimit(5, 60) // 每分钟最多 5 次
  @UseGuards(RateLimitGuard)
  @ApiOperation({
    summary: '输入推荐码',
    description: '输入推荐码，双方获得奖励。被推荐人立即获得10个灵感值，推荐人在被推荐人首次创作后获得5个灵感值。',
  })
  @ApiResponse({
    status: 200,
    description: '使用成功',
    example: {
      credits: 23,
      message: '获得15个灵感值',
    },
  })
  @ApiResponse({
    status: 400,
    description: '推荐码无效或已使用过',
    example: {
      statusCode: 400,
      message: '已使用过推荐码',
      error: 'Bad Request',
    },
  })
  async applyReferralCode(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: ApplyReferralCodeDto,
  ) {
    return this.creditsService.applyReferralCode(user.id, dto.code, dto.ipAddress);
  }

  @Post('daily-login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '领取每日登录奖励',
    description: '每天首次登录后调用此接口领取3个灵感值。每日只能领取一次，凌晨0点重置。',
  })
  @ApiResponse({
    status: 200,
    description: '领取成功',
    example: {
      credits: 26,
      message: '获得3个灵感值',
    },
  })
  @ApiResponse({
    status: 400,
    description: '今日已领取',
    example: {
      statusCode: 400,
      message: '今日已领取',
      error: 'Bad Request',
    },
  })
  async claimDailyLoginReward(@CurrentUser() user: CurrentUserData) {
    return this.creditsService.claimDailyLoginReward(user.id);
  }

  @Get('history')
  @ApiOperation({
    summary: '获取灵感值变动历史',
    description: '获取灵感值的收支历史记录，支持分页。',
  })
  @ApiQuery({ name: 'page', required: false, description: '页码', example: 1, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页数量', example: 20, type: Number })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: '770e8400-e29b-41d4-a716-446655440000',
          changeType: 'earn',
          amount: 3,
          reason: 'daily_login',
          description: '每日登录奖励',
          createdAt: '2026-03-25T10:00:00.000Z',
        },
        {
          id: '770e8400-e29b-41d4-a716-446655440001',
          changeType: 'spend',
          amount: 1,
          reason: 'create_music',
          description: '创建音乐消耗',
          createdAt: '2026-03-25T09:00:00.000Z',
        },
      ],
      total: 15,
    },
  })
  async getCreditHistory(
    @CurrentUser() user: CurrentUserData,
    @Query() query: GetCreditsDto,
  ) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    return this.creditsService.getCreditHistory(user.id, page, pageSize);
  }

  @Get('tasks')
  @ApiOperation({
    summary: '获取任务列表',
    description: '获取所有任务及完成状态，包括每日登录、推荐码、版权登记、首次分享等任务。',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: 'daily_login',
          name: '每日登录',
          description: '每天登录领取灵感值',
          reward: 3,
          completed: true,
          canClaim: false,
        },
        {
          id: 'referral_code',
          name: '输入推荐码',
          description: '输入推荐码获得灵感值',
          reward: 15,
          completed: true,
          canClaim: false,
        },
        {
          id: 'copyright_registration',
          name: '版权登记',
          description: '完成版权信息填写',
          reward: 10,
          completed: false,
          canClaim: true,
        },
        {
          id: 'first_share',
          name: '首次分享',
          description: '首次分享音乐到发现广场',
          reward: 5,
          completed: true,
          canClaim: false,
        },
      ],
    },
  })
  async getTasks(@CurrentUser() user: CurrentUserData) {
    return this.creditsService.getTasks(user.id);
  }

  @Get('referral-stats')
  @ApiOperation({
    summary: '获取推荐统计',
    description: '获取推荐相关统计，包括推荐码、已邀请人数、已获得奖励等。',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      referralCode: 'MU2K9X7P',
      totalInvited: 3,
      totalEarned: 15,
      inviteeReward: 10,
      inviterReward: 5,
    },
  })
  async getReferralStats(@CurrentUser() user: CurrentUserData) {
    return this.creditsService.getReferralStats(user.id);
  }
}
