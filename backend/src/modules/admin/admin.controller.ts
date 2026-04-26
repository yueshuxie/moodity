import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { CostStatsService } from './cost-stats.service';
import { UserRole } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import {
  ReportQueryDto,
  HandleReportDto,
  MusicQueryDto,
  MoodSceneQueryDto,
  PresetOptionQueryDto,
  CreatePresetOptionDto,
  UpdatePresetOptionDto,
  CreateMoodSceneDto,
  UpdateMoodSceneDto,
  TakedownMusicDto,
  RestoreMusicDto,
  BanUserDto,
  UnbanUserDto,
  GenerationJobQueryDto,
  CopyrightJobQueryDto,
  AuditLogQueryDto,
} from './dto/admin.dto';
import { MessageResponseDto, PaginationMetaDto } from '../../common/dto/response.dto';

@ApiTags('后台管理')
@Controller('admin')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly costStatsService: CostStatsService,
  ) {}

  // ==================== 仪表盘 ====================

  @Get('dashboard/stats')
  @ApiOperation({
    summary: '获取仪表盘统计数据',
    description: '获取管理后台仪表盘所需的统计数据，包括用户数、音乐数、举报数等关键指标。'
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      totalUsers: 10000,
      totalMusics: 50000,
      totalReports: 150,
      pendingReports: 25,
      totalGenerationJobs: 100000,
      failedJobs: 500
    }
  })
  async getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  // ==================== 举报管理 ====================

  @Get('reports')
  @ApiOperation({
    summary: '获取举报列表',
    description: '获取用户提交的举报列表，支持按状态和举报类型筛选。'
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['pending', 'reviewing', 'resolved', 'dismissed'],
    description: '举报状态筛选',
    example: 'pending'
  })
  @ApiQuery({
    name: 'targetType',
    required: false,
    enum: ['music', 'user', 'comment'],
    description: '举报对象类型',
    example: 'music'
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
          reporterId: '660e8400-e29b-41d4-a716-446655440001',
          targetType: 'music',
          targetId: '550e8400-e29b-41d4-a716-446655440000',
          reason: '内容违规',
          status: 'pending',
          createdAt: '2024-01-15T00:00:00.000Z'
        }
      ],
      pagination: { page: 1, pageSize: 20, total: 150, totalPages: 8, hasMore: true }
    }
  })
  async getReports(@Query() query: ReportQueryDto) {
    return this.adminService.getReports({
      status: query.status as any,
      targetType: query.targetType as any,
      page: query.page || 1,
      pageSize: query.pageSize || 20,
    });
  }

  @Post('reports/:id/handle')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '处理举报',
    description: '管理员处理用户举报。可执行的操作包括：dismiss（驳回举报）、takedown（下架内容）、ban_user（封禁用户）。'
  })
  @ApiParam({
    name: 'id',
    description: '举报 ID',
    example: '770e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '处理成功',
    type: MessageResponseDto,
    example: { message: '处理成功' }
  })
  @ApiResponse({
    status: 404,
    description: '举报不存在',
    example: { statusCode: 404, message: '举报不存在', error: 'Not Found' }
  })
  async handleReport(
    @Param('id', ParseUUIDPipe) reportId: string,
    @CurrentUser() user: CurrentUserData,
    @Body() dto: HandleReportDto,
  ) {
    await this.adminService.handleReport(reportId, user.id, dto.action, dto.note);
    return { message: '处理成功' };
  }

  // ==================== 内容管理 ====================

  @Get('musics')
  @ApiOperation({
    summary: '获取音乐列表',
    description: '获取后台管理音乐列表，包含 private/shared/public 在内的全部音乐记录。',
  })
  @ApiQuery({ name: 'page', required: false, description: '页码', example: 1, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页数量', example: 20, type: Number })
  @ApiQuery({ name: 'search', required: false, description: '搜索关键词', example: 'uplifting' })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: '550e8400-e29b-41d4-a716-446655440000',
          title: 'uplifting, pop, piano',
          visibility: 'Private',
          moderationStatus: 'Normal',
          provider: 'acestep',
          moodSceneId: '0d4067e8-d1d5-434c-bb5f-c19a2dbc883d',
          resonanceCount: 0,
          author: {
            id: '660e8400-e29b-41d4-a716-446655440001',
            name: 'abel',
            email: 'hh@qq.com',
          },
          createdAt: '2026-03-26T12:06:40.417Z',
        },
      ],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1, hasMore: false },
    },
  })
  async getMusics(@Query() query: MusicQueryDto) {
    return this.adminService.getMusics({
      page: query.page || 1,
      pageSize: query.pageSize || 20,
      search: query.search,
    });
  }

  @Get('musics/:id')
  @ApiOperation({
    summary: '获取音乐详情',
    description: '获取后台管理用的单曲详情，包含歌词、作者、播放地址、主题与生成信息。',
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      title: 'Rainy Night Piano',
      description: 'A calm rainy night piano instrumental',
      lyrics: '[instrumental]',
      visibility: 'Private',
      provider: 'acestep',
      moodSceneId: '5b0ed829-7dab-4786-ab8a-b40460e097ab',
      resolvedConfig: {
        emotionTag: 'sad',
        scenePreset: 'self_listening',
        style: 'cinematic',
        instruments: ['piano', 'synth'],
        tempo: 'slow',
        duration: 30,
        weather: 'rainy',
        timeOfDay: 'evening',
        activity: 'commuting_home',
        location: 'subway',
        bpm: 78,
        key: 'F',
        mode: 'minor',
        moodWeight: 0.88,
        complexity: 3,
        energy: 0.32,
      },
      aiInputs: {
        llmPackageInput: {
          provider: 'zhipu',
          systemPrompt: 'You are a Grammy-winning lyricist and music producer...',
          userPrompt: 'Description: 请给我关于夏天的歌曲\\nStyle: Pop\\nMood: Happy\\nTempo: Medium\\nLanguage: Chinese',
        },
        llmPackageOutput: {
          prompts: 'synth-pop, bright, sunny, uplifting, 110 BPM',
          lyrics: '[verse]\\n阳光洒在沙滩上\\n海风轻轻吹过脸庞\\n[chorus]\\n夏天的风吹过每个角落',
        },
        minimaxFinalInput: {
          prompt: 'synth-pop, bright, sunny, uplifting, 110 BPM',
          lyrics: '[verse]\\n阳光洒在沙滩上\\n海风轻轻吹过脸庞\\n[chorus]\\n夏天的风吹过每个角落',
        },
      },
      author: {
        id: '660e8400-e29b-41d4-a716-446655440001',
        name: 'abel',
        email: 'hh@qq.com',
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: { statusCode: 404, message: '音乐不存在', error: 'Not Found' },
  })
  async getMusicDetail(@Param('id', ParseUUIDPipe) musicId: string) {
    return this.adminService.getMusicDetail(musicId);
  }

  @Get('mood-scenes')
  @ApiOperation({
    summary: '获取情绪场景预设列表',
    description: '后台运营侧管理 mood scenes，支持搜索、分页和启用状态筛选。',
  })
  @ApiQuery({ name: 'search', required: false, description: '搜索 code / 名称 / 描述', example: 'rainy' })
  @ApiQuery({ name: 'enabled', required: false, description: '是否启用', example: true, type: Boolean })
  @ApiQuery({ name: 'page', required: false, description: '页码', example: 1, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页数量', example: 20, type: Number })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
          code: 'personal-listening',
          enabled: true,
          displayOrder: 16,
          emoji: '🎧',
          names: { zh: '深夜自己听听', en: 'Late-night Personal Listening' },
          descriptions: {
            zh: '夜深时，戴上耳机整理心情。',
            en: 'A private listening preset for late-night emotions.',
          },
          defaults: { emotionType: 'melancholy', scenePreset: 'self_listening', style: 'ambient' },
          musicParams: { bpm: 72, key: 'D', mode: 'minor' },
        },
      ],
      pagination: { page: 1, pageSize: 20, total: 5, totalPages: 1, hasMore: false },
    },
  })
  async getMoodScenes(@Query() query: MoodSceneQueryDto) {
    return this.adminService.getMoodScenes({
      search: query.search,
      enabled: query.enabled,
      page: query.page || 1,
      pageSize: query.pageSize || 20,
    });
  }

  @Get('mood-scenes/:id')
  @ApiOperation({
    summary: '获取情绪场景预设详情',
    description: '获取后台运营侧 mood scene 详情，包含 locales、defaults、musicParams 和 metadata。',
  })
  @ApiParam({
    name: 'id',
    description: 'mood scene ID',
    example: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      id: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
      code: 'personal-listening',
      enabled: true,
      displayOrder: 16,
      emoji: '🎧',
      names: { zh: '深夜自己听听', en: 'Late-night Personal Listening' },
      descriptions: {
        zh: '夜深时，戴上耳机整理心情。',
        en: 'A private listening preset for late-night emotions.',
      },
      defaults: { emotionType: 'melancholy', scenePreset: 'self_listening', style: 'ambient' },
      musicParams: { bpm: 72, key: 'D', mode: 'minor', moodWeight: 0.92 },
      metadata: {},
    },
  })
  async getMoodSceneDetail(@Param('id', ParseUUIDPipe) moodSceneId: string) {
    return this.adminService.getMoodSceneDetail(moodSceneId);
  }

  @Get('preset-options')
  @ApiOperation({
    summary: '获取基础预设列表',
    description: '后台运营侧管理 Layer 2 基础预设，包括情绪、场景、风格、乐器、节奏、天气和时段。',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    enum: ['emotion', 'scene', 'style', 'instrument', 'tempo', 'weather', 'time_of_day'],
    description: '基础预设分类',
    example: 'emotion',
  })
  @ApiQuery({ name: 'search', required: false, description: '搜索 code / 名称 / 描述', example: 'rain' })
  @ApiQuery({ name: 'enabled', required: false, description: '是否启用', example: true, type: Boolean })
  @ApiQuery({ name: 'page', required: false, description: '页码', example: 1, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页数量', example: 20, type: Number })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
          category: 'emotion',
          code: 'melancholy',
          enabled: true,
          displayOrder: 1,
          icon: '🌧️',
          names: { zh: '忧郁', en: 'Melancholy' },
          descriptions: {
            zh: '适合雨夜和安静独处时刻',
            en: 'Ideal for rainy nights and reflective moments.',
          },
          themeId: 'emotion-melancholy',
          themeVersion: 1,
          primaryColor: '#4F46E5',
          secondaryColor: '#9333EA',
          gradientDirection: '135deg',
          particleType: 'default',
          metadata: { family: 'mood' },
        },
      ],
      pagination: { page: 1, pageSize: 20, total: 8, totalPages: 1, hasMore: false },
    },
  })
  async getPresetOptions(@Query() query: PresetOptionQueryDto) {
    return this.adminService.getPresetOptions({
      category: query.category,
      search: query.search,
      enabled: query.enabled,
      page: query.page || 1,
      pageSize: query.pageSize || 20,
    });
  }

  @Get('preset-options/:id')
  @ApiOperation({
    summary: '获取基础预设详情',
    description: '获取后台运营侧 Layer 2 基础预设详情，包含多语言文案、主题字段和 metadata。',
  })
  @ApiParam({
    name: 'id',
    description: '基础预设 ID',
    example: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      id: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
      category: 'emotion',
      code: 'melancholy',
      enabled: true,
      displayOrder: 1,
      icon: '🌧️',
      names: { zh: '忧郁', en: 'Melancholy' },
      descriptions: {
        zh: '适合雨夜和安静独处时刻',
        en: 'Ideal for rainy nights and reflective moments.',
      },
      themeId: 'emotion-melancholy',
      themeVersion: 1,
      primaryColor: '#4F46E5',
      secondaryColor: '#9333EA',
      gradientDirection: '135deg',
      particleType: 'default',
      metadata: { family: 'mood' },
    },
  })
  async getPresetOptionDetail(@Param('id', ParseUUIDPipe) presetOptionId: string) {
    return this.adminService.getPresetOptionDetail(presetOptionId);
  }

  @Post('preset-options')
  @ApiOperation({
    summary: '创建基础预设',
    description: '后台运营创建新的 Layer 2 基础预设，写入数据库并更新 presets manifest。',
  })
  @ApiResponse({
    status: 201,
    description: '创建成功',
  })
  async createPresetOption(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreatePresetOptionDto,
  ) {
    return this.adminService.createPresetOption(dto, user.id);
  }

  @Put('preset-options/:id')
  @ApiOperation({
    summary: '更新基础预设',
    description: '后台运营更新 Layer 2 基础预设，支持调整文案、排序、启用状态、图标和主题字段。',
  })
  @ApiParam({
    name: 'id',
    description: '基础预设 ID',
    example: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
  })
  async updatePresetOption(
    @Param('id', ParseUUIDPipe) presetOptionId: string,
    @CurrentUser() user: CurrentUserData,
    @Body() dto: UpdatePresetOptionDto,
  ) {
    return this.adminService.updatePresetOption(presetOptionId, dto, user.id);
  }

  @Post('mood-scenes')
  @ApiOperation({
    summary: '创建情绪场景预设',
    description: '后台运营创建新的 mood scene 预设，写入数据库并更新配置 manifest。',
  })
  @ApiResponse({
    status: 201,
    description: '创建成功',
  })
  async createMoodScene(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateMoodSceneDto,
  ) {
    return this.adminService.createMoodScene(dto, user.id);
  }

  @Put('mood-scenes/:id')
  @ApiOperation({
    summary: '更新情绪场景预设',
    description: '后台运营更新 mood scene 预设，支持修改默认配置、隐藏 music params、排序和启用状态。',
  })
  @ApiParam({
    name: 'id',
    description: 'mood scene ID',
    example: '7a90f53a-7f70-4773-a1e8-ec86dfd9264a',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
  })
  async updateMoodScene(
    @Param('id', ParseUUIDPipe) moodSceneId: string,
    @CurrentUser() user: CurrentUserData,
    @Body() dto: UpdateMoodSceneDto,
  ) {
    return this.adminService.updateMoodScene(moodSceneId, dto, user.id);
  }

  @Post('musics/:id/takedown')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '下架音乐',
    description: '管理员下架违规音乐。被下架的音乐将不再对普通用户可见。'
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '下架成功',
    type: MessageResponseDto,
    example: { message: '下架成功' }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: { statusCode: 404, message: '音乐不存在', error: 'Not Found' }
  })
  async takedownMusic(
    @Param('id', ParseUUIDPipe) musicId: string,
    @CurrentUser() user: CurrentUserData,
    @Body() dto: TakedownMusicDto,
  ) {
    await this.adminService.takedownMusic(musicId, user.id, dto.reason);
    return { message: '下架成功' };
  }

  @Post('musics/:id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '恢复音乐',
    description: '管理员恢复已下架的音乐。恢复后音乐将重新对用户可见。'
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '恢复成功',
    type: MessageResponseDto,
    example: { message: '恢复成功' }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: { statusCode: 404, message: '音乐不存在', error: 'Not Found' }
  })
  async restoreMusic(
    @Param('id', ParseUUIDPipe) musicId: string,
    @CurrentUser() user: CurrentUserData,
    @Body() dto: RestoreMusicDto,
  ) {
    await this.adminService.restoreMusic(musicId, user.id, dto.reason);
    return { message: '恢复成功' };
  }

  // ==================== 用户管理 ====================

  @Get('users')
  @ApiOperation({
    summary: '获取用户列表',
    description: '获取平台用户列表，支持按用户名或邮箱搜索。'
  })
  @ApiQuery({ name: 'page', required: false, description: '页码', example: 1, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页数量', example: 20, type: Number })
  @ApiQuery({ name: 'search', required: false, description: '搜索关键词', example: 'test' })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: '660e8400-e29b-41d4-a716-446655440001',
          name: '测试用户',
          email: 'test@emotion.music',
          role: 'user',
          isActive: true,
          createdAt: '2024-01-15T00:00:00.000Z'
        }
      ],
      pagination: { page: 1, pageSize: 20, total: 100, totalPages: 5, hasMore: true }
    }
  })
  async getUsers(@Query() query: { page?: number; pageSize?: number; search?: string }) {
    return this.adminService.getUsers({
      page: query.page || 1,
      pageSize: query.pageSize || 20,
      search: query.search,
    });
  }

  @Post('users/:id/ban')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '封禁用户',
    description: '管理员封禁违规用户。被封禁的用户将无法登录和使用平台功能。'
  })
  @ApiParam({
    name: 'id',
    description: '用户 ID',
    example: '660e8400-e29b-41d4-a716-446655440001',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '封禁成功',
    type: MessageResponseDto,
    example: { message: '封禁成功' }
  })
  @ApiResponse({
    status: 404,
    description: '用户不存在',
    example: { statusCode: 404, message: '用户不存在', error: 'Not Found' }
  })
  async banUser(
    @Param('id', ParseUUIDPipe) userId: string,
    @CurrentUser() user: CurrentUserData,
    @Body() dto: BanUserDto,
  ) {
    await this.adminService.banUser(userId, user.id, dto.reason);
    return { message: '封禁成功' };
  }

  @Post('users/:id/unban')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '解封用户',
    description: '管理员解除对用户的封禁。解封后用户可以正常登录和使用平台功能。'
  })
  @ApiParam({
    name: 'id',
    description: '用户 ID',
    example: '660e8400-e29b-41d4-a716-446655440001',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '解封成功',
    type: MessageResponseDto,
    example: { message: '解封成功' }
  })
  @ApiResponse({
    status: 404,
    description: '用户不存在',
    example: { statusCode: 404, message: '用户不存在', error: 'Not Found' }
  })
  async unbanUser(
    @Param('id', ParseUUIDPipe) userId: string,
    @CurrentUser() user: CurrentUserData,
    @Body() dto: UnbanUserDto,
  ) {
    await this.adminService.unbanUser(userId, user.id, dto.reason);
    return { message: '解封成功' };
  }

  // ==================== 任务监控 ====================

  @Get('generation-jobs')
  @ApiOperation({
    summary: '获取 AI 生成任务列表',
    description: '获取所有音乐生成任务的列表，支持按状态筛选。用于监控任务执行情况。'
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['queued', 'generating', 'uploading', 'succeeded', 'failed'],
    description: '任务状态筛选',
    example: 'failed'
  })
  @ApiQuery({ name: 'page', required: false, description: '页码', example: 1, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页数量', example: 20, type: Number })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: '880e8400-e29b-41d4-a716-446655440000',
          userId: '660e8400-e29b-41d4-a716-446655440001',
          status: 'failed',
          errorMessage: 'AI 服务暂时不可用',
          createdAt: '2024-01-15T00:00:00.000Z'
        }
      ],
      pagination: { page: 1, pageSize: 20, total: 1000, totalPages: 50, hasMore: true }
    }
  })
  async getGenerationJobs(@Query() query: GenerationJobQueryDto) {
    return this.adminService.getGenerationJobs({
      status: query.status as any,
      page: query.page || 1,
      pageSize: query.pageSize || 20,
    });
  }

  @Post('generation-jobs/:id/retry')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '重试生成任务',
    description: '将失败的音乐生成任务重新加入处理队列。'
  })
  @ApiParam({
    name: 'id',
    description: '任务 ID',
    example: '880e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '已加入重试队列',
    type: MessageResponseDto,
    example: { message: '已加入重试队列' }
  })
  @ApiResponse({
    status: 404,
    description: '任务不存在',
    example: { statusCode: 404, message: '任务不存在', error: 'Not Found' }
  })
  async retryGenerationJob(
    @Param('id', ParseUUIDPipe) jobId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    await this.adminService.retryGenerationJob(jobId, user.id);
    return { message: '已加入重试队列' };
  }

  @Get('copyright-jobs')
  @ApiOperation({
    summary: '获取版权确权任务列表',
    description: '获取版权确权任务的列表，支持按状态筛选。用于监控版权处理进度。'
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['claim_requested', 'processing', 'claimed', 'anchored', 'failed'],
    description: '任务状态筛选',
    example: 'claim_requested'
  })
  @ApiQuery({ name: 'page', required: false, description: '页码', example: 1, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页数量', example: 20, type: Number })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: '990e8400-e29b-41d4-a716-446655440000',
          musicId: '550e8400-e29b-41d4-a716-446655440000',
          status: 'processing',
          createdAt: '2024-01-15T00:00:00.000Z'
        }
      ],
      pagination: { page: 1, pageSize: 20, total: 500, totalPages: 25, hasMore: true }
    }
  })
  async getCopyrightJobs(@Query() query: CopyrightJobQueryDto) {
    return this.adminService.getCopyrightJobs({
      status: query.status as any,
      page: query.page || 1,
      pageSize: query.pageSize || 20,
    });
  }

  // ==================== 审计日志 ====================

  @Get('audit-logs')
  @ApiOperation({
    summary: '获取操作审计日志',
    description: '获取管理员操作的历史记录，用于审计和追踪管理员行为。'
  })
  @ApiQuery({
    name: 'adminId',
    required: false,
    description: '管理员 ID 筛选',
    example: '660e8400-e29b-41d4-a716-446655440001',
    type: 'string',
  })
  @ApiQuery({
    name: 'action',
    required: false,
    description: '操作类型',
    example: 'takedown'
  })
  @ApiQuery({
    name: 'targetType',
    required: false,
    description: '目标对象类型',
    example: 'music'
  })
  @ApiQuery({ name: 'page', required: false, description: '页码', example: 1, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, description: '每页数量', example: 20, type: Number })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: '990e8400-e29b-41d4-a716-446655440001',
          adminId: '660e8400-e29b-41d4-a716-446655440001',
          action: 'takedown',
          targetType: 'music',
          targetId: '550e8400-e29b-41d4-a716-446655440000',
          reason: '内容违规',
          createdAt: '2024-01-15T00:00:00.000Z'
        }
      ],
      pagination: { page: 1, pageSize: 20, total: 1000, totalPages: 50, hasMore: true }
    }
  })
  async getAuditLogs(@Query() query: AuditLogQueryDto) {
    return this.adminService.getAuditLogs({
      adminId: query.adminId,
      action: query.action,
      targetType: query.targetType,
      page: query.page || 1,
      pageSize: query.pageSize || 20,
    });
  }

  // ==================== 成本统计 ====================

  @Get('cost-stats/overview')
  @ApiOperation({
    summary: '获取成本总览',
    description: '获取 AI 服务成本的总览数据，包括总调用次数和总费用。'
  })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: '开始日期 (YYYY-MM-DD)',
    example: '2024-01-01'
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: '结束日期 (YYYY-MM-DD)',
    example: '2024-01-31'
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      totalCalls: 100000,
      totalCost: 5000.00,
      currency: 'USD'
    }
  })
  async getCostOverview(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.costStatsService.getOverallStats({
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
  }

  @Get('cost-stats/daily')
  @ApiOperation({
    summary: '获取每日成本统计',
    description: '获取按日统计的 AI 服务成本数据，用于分析成本趋势。'
  })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: '开始日期 (YYYY-MM-DD)',
    example: '2024-01-01'
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: '结束日期 (YYYY-MM-DD)',
    example: '2024-01-31'
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          date: '2024-01-15',
          calls: 5000,
          cost: 250.00
        }
      ],
      total: 5000
    }
  })
  async getDailyCostStats(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.costStatsService.getDailyStats({
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
  }

  @Get('cost-stats/by-provider')
  @ApiOperation({
    summary: '按 Provider 获取成本统计',
    description: '获取按 AI 服务提供商分类的成本统计数据，用于分析各提供商的费用占比。'
  })
  @ApiQuery({
    name: 'startDate',
    required: false,
    description: '开始日期 (YYYY-MM-DD)',
    example: '2024-01-01'
  })
  @ApiQuery({
    name: 'endDate',
    required: false,
    description: '结束日期 (YYYY-MM-DD)',
    example: '2024-01-31'
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          provider: 'openai',
          calls: 60000,
          cost: 3000.00,
          percentage: 60
        },
        {
          provider: 'anthropic',
          calls: 40000,
          cost: 2000.00,
          percentage: 40
        }
      ],
      total: 5000.00
    }
  })
  async getProviderCostStats(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.costStatsService.getProviderStats({
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
  }

  @Get('cost-stats/recent-jobs')
  @ApiOperation({
    summary: '获取最近的生成任务',
    description: '获取最近执行的 AI 生成任务记录，用于实时监控和调试。'
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: '返回数量',
    example: 10,
    type: Number
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    example: {
      items: [
        {
          id: '880e8400-e29b-41d4-a716-446655440000',
          musicId: '550e8400-e29b-41d4-a716-446655440000',
          provider: 'openai',
          cost: 0.05,
          status: 'succeeded',
          createdAt: '2024-01-15T00:00:00.000Z'
        }
      ]
    }
  })
  async getRecentJobs(@Query('limit') limit?: number) {
    return this.costStatsService.getRecentJobs(limit || 10);
  }

  // ==================== 灵感值规则管理 ====================

  @Put('credit-rules/:code')
  @ApiOperation({
    summary: '更新灵感值规则',
    description: '更新指定规则配置的数值。'
  })
  @ApiParam({
    name: 'code',
    description: '规则代码',
    example: 'daily_login',
    type: 'string'
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
    type: MessageResponseDto,
    example: { message: '更新成功' }
  })
  async updateCreditRule(
    @Param('code') code: string,
    @Body() body: { amount: number },
  ) {
    await this.adminService.updateCreditRule(code, body.amount);
    return { message: '更新成功' };
  }

  @Post('credit-rules/reload')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '重新加载灵感值规则',
    description: '从数据库重新加载所有规则配置到内存缓存。'
  })
  @ApiResponse({
    status: 200,
    description: '重新加载成功',
    type: MessageResponseDto,
    example: { message: '重新加载成功' }
  })
  async reloadCreditRules() {
    await this.adminService.reloadCreditRules();
    return { message: '重新加载成功' };
  }
}
