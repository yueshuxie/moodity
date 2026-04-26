import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
  ApiHeader,
} from '@nestjs/swagger';
import { MusicService } from './music.service';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Locale } from '../../common/decorators/locale.decorator';
import {
  CreateMusicGenerationDto,
  UpdateVisibilityDto,
  MusicQueryDto,
  CreateShareLinkDto,
  ReportMusicPlayDto,
} from './dto/music.dto';
import {
  EmotionMetadataListResponseDto,
  MoodSceneMetadataListResponseDto,
  MusicGenerationJobDto,
  MusicInfoDto,
  MusicListResponseDto,
  ShareLinkResponseDto,
  PlayReportResponseDto,
  DownloadUrlResponseDto,
  MessageResponseDto,
  PaginationMetaDto,
  PresetsMetadataResponseDto,
  SceneMetadataListResponseDto,
  WeatherContextResponseDto,
} from '../../common/dto/response.dto';
import { EmotionType, ScenePreset } from '../../common/constants/emotion.constants';
import { SupportedLocale } from '../../common/constants/locale.constants';
import { MoodSceneCatalogService } from './services/mood-scene-catalog.service';
import { PresetCatalogService } from './services/preset-catalog.service';
import { RateLimit } from '../../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../../common/guards/rate-limit.guard';
import { WeatherService } from './services/weather.service';

@ApiTags('音乐')
@Controller('')
export class MusicController {
  constructor(
    private readonly musicService: MusicService,
    private readonly presetCatalogService: PresetCatalogService,
    private readonly moodSceneCatalogService: MoodSceneCatalogService,
    private readonly weatherService: WeatherService,
  ) {}

  // ==================== 多语言元数据 ====================

  @Get('meta/emotions')
  @Public()
  @ApiOperation({
    summary: '获取情绪元数据',
    description: '返回前端可直接使用的情绪选项，包含英文枚举值、本地化标签和主题配置。',
  })
  @ApiQuery({
    name: 'lang',
    required: false,
    enum: ['zh', 'en'],
    description: '响应语言，优先于 Accept-Language 请求头',
    example: 'en',
  })
  @ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: '语言请求头，支持 zh-CN / en-US，未传默认 en',
    example: 'en-US',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: EmotionMetadataListResponseDto,
  })
  async getEmotionMetadata(
    @Locale() locale: SupportedLocale,
  ) {
    return this.presetCatalogService.getEmotionMetadata(locale);
  }

  @Get('meta/scenes')
  @Public()
  @ApiOperation({
    summary: '获取场景元数据',
    description: '返回前端可直接使用的场景选项，包含英文枚举值和本地化标签。',
  })
  @ApiQuery({
    name: 'lang',
    required: false,
    enum: ['zh', 'en'],
    description: '响应语言，优先于 Accept-Language 请求头',
    example: 'en',
  })
  @ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: '语言请求头，支持 zh-CN / en-US，未传默认 en',
    example: 'en-US',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: SceneMetadataListResponseDto,
  })
  async getSceneMetadata(
    @Locale() locale: SupportedLocale,
  ) {
    return this.presetCatalogService.getSceneMetadata(locale);
  }

  @Get('meta/presets')
  @Public()
  @ApiOperation({
    summary: '获取聚合预设配置',
    description:
      '聚合返回情绪、场景、风格、乐器、节奏等基础配置，用于替代前端硬编码；配置来自数据库，数据库不可用时自动回退到内置常量。',
  })
  @ApiQuery({
    name: 'lang',
    required: false,
    enum: ['zh', 'en'],
    description: '响应语言，优先于 Accept-Language 请求头',
    example: 'en',
  })
  @ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: '语言请求头，支持 zh-CN / en-US，未传默认 en',
    example: 'en-US',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: PresetsMetadataResponseDto,
  })
  async getPresetsMetadata(
    @Locale() locale: SupportedLocale,
  ): Promise<PresetsMetadataResponseDto> {
    return this.presetCatalogService.getPresetsMetadata(locale);
  }

  @Get('meta/mood-scenes')
  @Public()
  @ApiOperation({
    summary: '获取情绪场景预设组合',
    description:
      '返回后端管理的情绪+场景预设组合。Lite 版仅暴露前端可见 defaults，不暴露内部 musicParams。',
  })
  @ApiQuery({
    name: 'lang',
    required: false,
    enum: ['zh', 'en'],
    description: '响应语言，优先于 Accept-Language 请求头',
    example: 'en',
  })
  @ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: '语言请求头，支持 zh-CN / en-US，未传默认 en',
    example: 'en-US',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: MoodSceneMetadataListResponseDto,
  })
  async getMoodScenesMetadata(
    @Locale() locale: SupportedLocale,
  ): Promise<MoodSceneMetadataListResponseDto> {
    return this.moodSceneCatalogService.getMoodScenesMetadata(locale);
  }

  @Get('meta/weather')
  @Public()
  @ApiOperation({
    summary: '获取当前天气上下文',
    description: '基于经纬度返回可直接注入生成参数的环境上下文（天气/时段/定位名）。',
  })
  @ApiQuery({
    name: 'lat',
    required: true,
    type: Number,
    example: 22.543096,
    description: '纬度',
  })
  @ApiQuery({
    name: 'lon',
    required: true,
    type: Number,
    example: 114.057868,
    description: '经度',
  })
  @ApiQuery({
    name: 'lang',
    required: false,
    enum: ['zh', 'en'],
    description: '语言，影响时段/文字展示',
  })
  @ApiQuery({
    name: 'provider',
    required: false,
    enum: ['auto', 'weatherapi', 'openweather'],
    description: '指定天气源（空默认按 WEATHER_PROVIDER 配置）',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: WeatherContextResponseDto,
  })
  async getWeatherContext(
    @Query('lat') lat: number,
    @Query('lon') lon: number,
    @Query('lang') lang: SupportedLocale = 'en',
    @Query('provider') provider?: 'auto' | 'weatherapi' | 'openweather',
  ): Promise<WeatherContextResponseDto> {
    const targetLang = lang === 'en' ? 'en' : 'zh';
    return this.weatherService.getWeatherContext(
      { lat, lon, lang: targetLang },
      targetLang,
      provider || 'auto',
    );
  }

  // ==================== 音乐生成 ====================

  @Post('music-generations')
  @ApiBearerAuth()
  @RateLimit(5, 60) // 每分钟最多 5 次
  @UseGuards(RateLimitGuard)
  @ApiOperation({
    summary: '创建音乐生成任务',
    description: '提交一个音乐生成任务。任务会异步处理，返回任务 ID 和初始状态。使用返回的 jobId 查询任务状态。每次创建音乐消耗1个灵感值，每日上限50个。'
  })
  @ApiResponse({
    status: 202,
    description: '任务已创建',
    type: MusicGenerationJobDto,
    example: {
      jobId: '550e8400-e29b-41d4-a716-446655440000',
      status: 'pending',
      statusMessage: '任务已提交，等待处理'
    }
  })
  @ApiResponse({
    status: 400,
    description: '灵感值不足或请求参数错误',
    example: {
      statusCode: 400,
      message: '灵感值不足',
      error: 'Bad Request'
    }
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
    example: {
      statusCode: 401,
      message: 'Unauthorized',
      error: 'Unauthorized'
    }
  })
  async createGenerationJob(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateMusicGenerationDto,
  ) {
    return this.musicService.createGenerationJob(user.id, dto);
  }

  @Get('music-generations/:jobId')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '查询生成任务状态',
    description: '查询音乐生成任务的状态和进度。任务状态包括：pending（等待中）、processing（处理中）、completed（已完成）、failed（失败）。'
  })
  @ApiParam({
    name: 'jobId',
    description: '任务 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '任务信息',
    type: MusicGenerationJobDto,
  })
  @ApiResponse({
    status: 404,
    description: '任务不存在',
    example: {
      statusCode: 404,
      message: '任务不存在',
      error: 'Not Found'
    }
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
    example: {
      statusCode: 401,
      message: 'Unauthorized',
      error: 'Unauthorized'
    }
  })
  async getGenerationJob(
    @Param('jobId') jobId: string,
    @Locale() locale: SupportedLocale,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.musicService.getGenerationJob(jobId, user.id, locale);
  }

  // ==================== 音乐库 ====================

  @Get('musics')
  @Public()
  @ApiOperation({
    summary: '获取音乐列表',
    description: '获取音乐列表，支持多种查询方式：发现页（discover）、我的音乐（my）、收藏（favorites）。支持按推荐、热门、最新、共鸣数排序。'
  })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['discover', 'my', 'favorites'],
    description: '列表类型：discover-发现页公开音乐，my-我创建的音乐，favorites-我收藏的音乐',
    example: 'discover'
  })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: ['recommended', 'hot', 'latest', 'resonance'],
    description: '排序方式：recommended-按推荐分数（播放+共鸣+收藏+新鲜度衰减），hot-按播放量，latest-按时间，resonance-按共鸣数',
    example: 'hot'
  })
  @ApiQuery({
    name: 'emotionTag',
    required: false,
    description: '情绪标签筛选',
    example: 'happy'
  })
  @ApiQuery({
    name: 'search',
    required: false,
    description: '搜索关键词（标题、描述）',
    example: '快乐'
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: '页码，从1开始',
    example: 1,
    type: Number
  })
  @ApiQuery({
    name: 'pageSize',
    required: false,
    description: '每页数量，默认20，最大100',
    example: 20,
    type: Number
  })
  @ApiQuery({
    name: 'lang',
    required: false,
    enum: ['zh', 'en'],
    description: '响应语言，优先于 Accept-Language 请求头',
    example: 'en',
  })
  @ApiQuery({
    name: 'authorId',
    required: false,
    description: '按作者ID筛选音乐列表',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: '语言请求头，支持 zh-CN / en-US，未传默认 en',
    example: 'en-US',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: MusicListResponseDto,
    example: {
      items: [
        {
          id: '550e8400-e29b-41d4-a716-446655440000',
          title: '阳光明媚的午后',
          description: '一首轻快愉悦的音乐，适合阳光明媚的午后聆听',
          tags: ['happy', '快乐', '阳光', '午后'],
          emotionType: EmotionType.HAPPY,
          emotionLabel: '快乐',
          scenePreset: ScenePreset.CAFE_RESTAURANT,
          sceneLabel: '咖啡厅/餐厅',
          style: 'pop',
          themeConfig: {
            themeId: 'emotion-happy',
            themeVersion: 1,
            visualSeed: 123456789,
            primaryColor: '#FBBF24',
            secondaryColor: '#F97316',
            gradientDirection: '135deg',
            particleType: 'default',
          },
          duration: 180,
          audioUrl: 'https://storage.example.com/music/xxx.mp3',
          visibility: 'Public',
          isCertified: false,
          resonanceCount: 156,
          favoriteCount: 89,
          playCount: 1234,
          author: {
            id: '660e8400-e29b-41d4-a716-446655440001',
            name: '音乐达人',
            avatar: 'https://example.com/avatar.jpg'
          },
          createdAt: '2024-01-01T00:00:00.000Z'
        }
      ],
      pagination: {
        page: 1,
        pageSize: 20,
        total: 500,
        totalPages: 25,
        hasMore: true
      }
    }
  })
  async getMusicList(
    @CurrentUser() user: CurrentUserData | undefined,
    @Query() query: MusicQueryDto,
    @Locale() locale: SupportedLocale,
  ) {
    return this.musicService.getMusicList(user?.id, query, locale);
  }

  @Get('musics/:id')
  @Public()
  @ApiOperation({
    summary: '获取音乐详情',
    description: '获取指定音乐的详细信息。私有音乐仅创作者可访问，分享的音乐可通过 shareToken 访问。'
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiQuery({
    name: 'shareToken',
    required: false,
    description: '分享令牌（访问分享的音乐时需要）',
    example: 'abc123xyz'
  })
  @ApiQuery({
    name: 'lang',
    required: false,
    enum: ['zh', 'en'],
    description: '响应语言，优先于 Accept-Language 请求头',
    example: 'en',
  })
  @ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: '语言请求头，支持 zh-CN / en-US，未传默认 en',
    example: 'en-US',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: MusicInfoDto,
    example: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      title: '阳光明媚的午后',
      description: '一首轻快愉悦的音乐，适合阳光明媚的午后聆听',
      tags: ['happy', '快乐', '阳光', '午后'],
      emotionType: EmotionType.HAPPY,
      emotionLabel: '快乐',
      scenePreset: ScenePreset.CAFE_RESTAURANT,
      sceneLabel: '咖啡厅/餐厅',
      style: 'pop',
      moodSceneId: '0d4067e8-d1d5-434c-bb5f-c19a2dbc883d',
      generationConfig: {
        emotionTag: 'happy',
        scenePreset: 'cafe_restaurant',
        style: 'pop',
        instruments: ['piano', 'drums'],
        tempo: 'medium',
        duration: 30,
        weather: 'sunny',
        timeOfDay: 'afternoon',
        activity: 'working',
        location: 'cafe_restaurant',
        lyricLanguage: 'en',
      },
      themeConfig: {
        themeId: 'emotion-happy',
        themeVersion: 1,
        visualSeed: 123456789,
        primaryColor: '#FBBF24',
        secondaryColor: '#F97316',
        gradientDirection: '135deg',
        particleType: 'default',
      },
      duration: 180,
      audioUrl: 'https://storage.example.com/music/xxx.mp3',
      visibility: 'Public',
      isCertified: true,
      certificateId: 'CERT-20240326-001',
      resonanceCount: 156,
      favoriteCount: 89,
      playCount: 1234,
      author: {
        id: '660e8400-e29b-41d4-a716-446655440001',
        name: '音乐达人',
        avatar: 'https://example.com/avatar.jpg'
      },
      createdAt: '2024-01-01T00:00:00.000Z'
    }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在或无权访问',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  @ApiResponse({
    status: 403,
    description: '无权访问',
    example: {
      statusCode: 403,
      message: '无权访问此音乐',
      error: 'Forbidden'
    }
  })
  async getMusicById(
    @Param('id', ParseUUIDPipe) musicId: string,
    @CurrentUser() user: CurrentUserData | undefined,
    @Locale() locale: SupportedLocale,
    @Query('shareToken') shareToken?: string,
  ) {
    return this.musicService.getMusicById(musicId, user?.id, shareToken, locale);
  }

  @Get('musics/:id/download')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '获取音乐下载地址',
    description: '仅允许创作者下载自己的音乐文件。返回一个短时效下载地址，浏览器将直接连接对象存储下载文件。',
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
    type: DownloadUrlResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: '只能下载自己的音乐',
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
  })
  async getMusicDownloadUrl(
    @Param('id', ParseUUIDPipe) musicId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.musicService.getMusicDownloadUrl(musicId, user.id);
  }

  @Post('musics/:id/play')
  @Public()
  @RateLimit(30, 60)
  @UseGuards(RateLimitGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '上报一次有效播放',
    description: '当前端确认用户已开始有效播放后调用。对公开音乐开放；共享音乐可通过 shareToken 上报。',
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
    description: '播放已记录',
    type: PlayReportResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: '无权访问此音乐',
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
  })
  async reportMusicPlay(
    @Param('id', ParseUUIDPipe) musicId: string,
    @Body() body: ReportMusicPlayDto,
    @CurrentUser() user: CurrentUserData | undefined,
  ) {
    return this.musicService.reportMusicPlay(musicId, body, user?.id);
  }

  @Delete('musics/:id')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '删除音乐',
    description: '删除指定的音乐。仅创作者可以删除自己的音乐。删除后音乐文件和关联数据将被永久删除。'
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
    description: '删除成功',
    type: MessageResponseDto,
    example: { message: '删除成功' }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  @ApiResponse({
    status: 403,
    description: '无权删除',
    example: {
      statusCode: 403,
      message: '无权删除此音乐',
      error: 'Forbidden'
    }
  })
  async deleteMusic(
    @Param('id', ParseUUIDPipe) musicId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    await this.musicService.deleteMusic(musicId, user.id);
    return { message: '删除成功' };
  }

  // ==================== 分享与发布 ====================

  @Post('musics/:id/share-links')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '生成分享链接',
    description: '为指定音乐生成一个分享链接。分享链接可以允许他人访问私有或未发布的音乐。链接有效期默认为7天。'
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 201,
    description: '分享链接已生成',
    type: ShareLinkResponseDto,
    example: {
      shareToken: 'abc123xyz456',
      shareUrl: 'https://app.example.com/share/abc123xyz456'
    }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  @ApiResponse({
    status: 403,
    description: '无权分享',
    example: {
      statusCode: 403,
      message: '无权分享此音乐',
      error: 'Forbidden'
    }
  })
  async createShareLink(
    @Param('id', ParseUUIDPipe) musicId: string,
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateShareLinkDto,
  ) {
    return this.musicService.createShareLink(musicId, user.id, dto);
  }

  @Post('musics/:id/publish')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '发布到发现页',
    description: '将音乐发布到发现页，使其对所有用户可见。发布后音乐的 visibility 将变为 public。'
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
    description: '发布成功',
    type: MessageResponseDto,
    example: { message: '发布成功' }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  @ApiResponse({
    status: 403,
    description: '无权发布',
    example: {
      statusCode: 403,
      message: '无权发布此音乐',
      error: 'Forbidden'
    }
  })
  async publishToDiscover(
    @Param('id', ParseUUIDPipe) musicId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    await this.musicService.publishToDiscover(musicId, user.id);
    return { message: '发布成功' };
  }

  @Post('musics/:id/unpublish')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '取消发布',
    description: '将音乐从发现页撤下，变为私有状态。已分享的链接仍然有效。'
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
    description: '取消发布成功',
    type: MessageResponseDto,
    example: { message: '取消发布成功' }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  async unpublish(
    @Param('id', ParseUUIDPipe) musicId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    await this.musicService.unpublish(musicId, user.id);
    return { message: '取消发布成功' };
  }

  @Post('musics/:id/unshare')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '取消分享',
    description: '取消音乐的分享状态，使所有分享链接失效。'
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
    description: '取消分享成功',
    type: MessageResponseDto,
    example: { message: '取消分享成功' }
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在',
    example: {
      statusCode: 404,
      message: '音乐不存在',
      error: 'Not Found'
    }
  })
  async unshare(
    @Param('id', ParseUUIDPipe) musicId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    await this.musicService.unshare(musicId, user.id);
    return { message: '取消分享成功' };
  }

  @Public()
  @Get('share/:token')
  @ApiOperation({
    summary: '通过分享链接访问',
    description: '通过分享令牌访问音乐。即使音乐是私有的，持有有效分享令牌的用户也可以访问。'
  })
  @ApiParam({
    name: 'token',
    description: '分享令牌',
    example: 'abc123xyz456',
    type: 'string'
  })
  @ApiQuery({
    name: 'lang',
    required: false,
    enum: ['zh', 'en'],
    description: '响应语言，优先于 Accept-Language 请求头',
    example: 'en',
  })
  @ApiHeader({
    name: 'Accept-Language',
    required: false,
    description: '语言请求头，支持 zh-CN / en-US，未传默认 en',
    example: 'en-US',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: MusicInfoDto,
    example: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      title: '阳光明媚的午后',
      description: '一首轻快愉悦的音乐',
      tags: ['happy', '快乐', '阳光', '午后'],
      emotionType: EmotionType.HAPPY,
      emotionLabel: '快乐',
      scenePreset: ScenePreset.CAFE_RESTAURANT,
      sceneLabel: '咖啡厅/餐厅',
      style: 'pop',
      themeConfig: {
        themeId: 'emotion-happy',
        themeVersion: 1,
        visualSeed: 123456789,
        primaryColor: '#FBBF24',
        secondaryColor: '#F97316',
        gradientDirection: '135deg',
        particleType: 'default',
      },
      duration: 180,
      audioUrl: 'https://storage.example.com/music/xxx.mp3',
      visibility: 'Shared',
      isCertified: false,
      resonanceCount: 156,
      favoriteCount: 89,
      playCount: 1234,
      author: {
        id: '660e8400-e29b-41d4-a716-446655440001',
        name: '音乐达人',
        avatar: 'https://example.com/avatar.jpg'
      },
      createdAt: '2024-01-01T00:00:00.000Z'
    }
  })
  @ApiResponse({
    status: 404,
    description: '分享链接无效或已过期',
    example: {
      statusCode: 404,
      message: '分享链接无效或已过期',
      error: 'Not Found'
    }
  })
  async getMusicByShareToken(
    @Param('token') shareToken: string,
    @CurrentUser() user: CurrentUserData | undefined,
    @Locale() locale: SupportedLocale,
  ) {
    return this.musicService.getMusicByShareToken(shareToken, user?.id, locale);
  }
}
