import {
  Controller,
  Post,
  Delete,
  Get,
  Param,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { SocialService } from './social.service';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from './dto/social.dto';
import {
  MessageResponseDto,
  FollowListResponseDto,
  RecentResonatorsResponseDto,
} from '../../common/dto/response.dto';
import { Public } from '../../common/decorators/public.decorator';
import { ResonatorQueryDto } from './dto/social.dto';

@ApiTags('社交')
@Controller('')
export class SocialController {
  constructor(private readonly socialService: SocialService) {}

  // ==================== 共鸣 ====================

  @Post('musics/:id/resonances')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '创建共鸣',
    description: '对音乐产生共鸣。共鸣表示这首音乐与你的情绪产生了共鸣。每个用户对每首音乐只能产生一次共鸣。'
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
    description: '共鸣成功',
    type: MessageResponseDto,
    example: { message: '共鸣成功' }
  })
  @ApiResponse({
    status: 400,
    description: '已经共鸣过',
    example: {
      statusCode: 400,
      message: '已经对该音乐产生过共鸣',
      error: 'Bad Request'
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
  async createResonance(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) musicId: string,
  ) {
    await this.socialService.createResonance(user.id, musicId);
    return { message: '共鸣成功' };
  }

  @Delete('musics/:id/resonances')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '取消共鸣',
    description: '取消对音乐的共鸣。'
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
    description: '取消共鸣成功',
    type: MessageResponseDto,
    example: { message: '取消共鸣成功' }
  })
  @ApiResponse({
    status: 404,
    description: '未产生过共鸣',
    example: {
      statusCode: 404,
      message: '未产生过共鸣',
      error: 'Not Found'
    }
  })
  async removeResonance(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) musicId: string,
  ) {
    await this.socialService.removeResonance(user.id, musicId);
    return { message: '取消共鸣成功' };
  }

  @Get('musics/:id/resonators')
  @Public()
  @ApiOperation({
    summary: '获取最近共鸣用户',
    description: '返回最近对该公开音乐产生共鸣的用户列表，可用于播放页展示最近共鸣头像。',
  })
  @ApiParam({
    name: 'id',
    description: '音乐 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: '返回数量，默认 6，最大 12',
    example: 6,
    type: Number,
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: RecentResonatorsResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: '音乐不存在或不可访问',
  })
  async getRecentResonators(
    @Param('id', ParseUUIDPipe) musicId: string,
    @Query() query: ResonatorQueryDto,
  ) {
    return this.socialService.getRecentResonators(musicId, query.limit ?? 6);
  }

  // ==================== 收藏 ====================

  @Post('musics/:id/favorites')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '收藏音乐',
    description: '收藏一首音乐到个人收藏夹。每个用户对每首音乐只能收藏一次。'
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
    description: '收藏成功',
    type: MessageResponseDto,
    example: { message: '收藏成功' }
  })
  @ApiResponse({
    status: 400,
    description: '已经收藏过',
    example: {
      statusCode: 400,
      message: '已经收藏过该音乐',
      error: 'Bad Request'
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
  async createFavorite(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) musicId: string,
  ) {
    await this.socialService.createFavorite(user.id, musicId);
    return { message: '收藏成功' };
  }

  @Delete('musics/:id/favorites')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '取消收藏',
    description: '取消收藏音乐。'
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
    description: '取消收藏成功',
    type: MessageResponseDto,
    example: { message: '取消收藏成功' }
  })
  @ApiResponse({
    status: 404,
    description: '未收藏过',
    example: {
      statusCode: 404,
      message: '未收藏过该音乐',
      error: 'Not Found'
    }
  })
  async removeFavorite(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) musicId: string,
  ) {
    await this.socialService.removeFavorite(user.id, musicId);
    return { message: '取消收藏成功' };
  }

  // ==================== 关注 ====================

  @Post('users/:id/follow')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '关注用户',
    description: '关注一个用户。关注后可以在关注列表中看到对方的动态。不能关注自己。'
  })
  @ApiParam({
    name: 'id',
    description: '目标用户 ID',
    example: '660e8400-e29b-41d4-a716-446655440001',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '关注成功',
    type: MessageResponseDto,
    example: { message: '关注成功' }
  })
  @ApiResponse({
    status: 400,
    description: '已经关注过或不能关注自己',
  })
  @ApiResponse({
    status: 404,
    description: '用户不存在',
    example: {
      statusCode: 404,
      message: '用户不存在',
      error: 'Not Found'
    }
  })
  async createFollow(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) targetUserId: string,
  ) {
    await this.socialService.createFollow(user.id, targetUserId);
    return { message: '关注成功' };
  }

  @Delete('users/:id/follow')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '取消关注',
    description: '取消关注用户。'
  })
  @ApiParam({
    name: 'id',
    description: '目标用户 ID',
    example: '660e8400-e29b-41d4-a716-446655440001',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '取消关注成功',
    type: MessageResponseDto,
    example: { message: '取消关注成功' }
  })
  @ApiResponse({
    status: 404,
    description: '未关注过',
    example: {
      statusCode: 404,
      message: '未关注过该用户',
      error: 'Not Found'
    }
  })
  async removeFollow(
    @CurrentUser() user: CurrentUserData,
    @Param('id', ParseUUIDPipe) targetUserId: string,
  ) {
    await this.socialService.removeFollow(user.id, targetUserId);
    return { message: '取消关注成功' };
  }

  @Get('users/:id/followers')
  @ApiOperation({
    summary: '获取粉丝列表',
    description: '获取指定用户的粉丝列表，支持分页。按关注时间倒序排列。'
  })
  @ApiParam({
    name: 'id',
    description: '用户 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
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
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: FollowListResponseDto,
    example: {
      items: [
        {
          id: '660e8400-e29b-41d4-a716-446655440001',
          name: '李四',
          avatar: 'https://example.com/avatar.jpg',
          followedAt: '2024-01-15T00:00:00.000Z'
        }
      ],
      pagination: {
        page: 1,
        pageSize: 20,
        total: 100,
        totalPages: 5,
        hasMore: true
      }
    }
  })
  async getFollowers(
    @Param('id', ParseUUIDPipe) userId: string,
    @Query() query: PaginationDto,
  ) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    return this.socialService.getFollowers(userId, page, pageSize);
  }

  @Get('users/:id/following')
  @ApiOperation({
    summary: '获取关注列表',
    description: '获取指定用户关注的用户列表，支持分页。按关注时间倒序排列。'
  })
  @ApiParam({
    name: 'id',
    description: '用户 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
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
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: FollowListResponseDto,
    example: {
      items: [
        {
          id: '660e8400-e29b-41d4-a716-446655440002',
          name: '王五',
          avatar: 'https://example.com/avatar2.jpg',
          followedAt: '2024-01-16T00:00:00.000Z'
        }
      ],
      pagination: {
        page: 1,
        pageSize: 20,
        total: 50,
        totalPages: 3,
        hasMore: true
      }
    }
  })
  async getFollowing(
    @Param('id', ParseUUIDPipe) userId: string,
    @Query() query: PaginationDto,
  ) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 20;
    return this.socialService.getFollowing(userId, page, pageSize);
  }
}
