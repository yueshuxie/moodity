import { Controller, Get, Put, Patch, Post, Delete, Body, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { UserService } from './user.service';
import { SocialService } from '../social/social.service';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { UpdateUserProfileDto, UpdateCreatorInfoStorageDto, UpsertCreatorIdentityVaultDto, PaginationDto } from './dto/user.dto';
import {
  UserInfoDto,
  UserPublicProfileDto,
  FollowListResponseDto,
  FollowUserDto,
  PaginationMetaDto,
  MessageResponseDto,
  CreatorIdentityVaultStatusDto,
  CreatorIdentityVaultRecoverDto,
} from '../../common/dto/response.dto';

@ApiTags('用户')
@Controller('users')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly socialService: SocialService,
  ) {}

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '获取当前用户详细信息',
    description: '获取当前登录用户的完整个人资料，包括敏感信息如邮箱、实名信息存储策略等。'
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: UserInfoDto,
    example: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: '张三',
      email: 'user@example.com',
      avatar: 'https://example.com/avatar.jpg',
      role: 'user',
      musicCount: 10,
      certifiedCount: 5,
      favoriteCount: 20,
      followersCount: 100,
      followingCount: 50,
      createdAt: '2024-01-01T00:00:00.000Z'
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
  async getCurrentUserDetailed(@CurrentUser() user: CurrentUserData) {
    return this.userService.getCurrentUserProfile(user.id);
  }

  @Put('me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '更新当前用户资料',
    description: '更新当前登录用户的昵称、头像和简介。'
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
    type: UserInfoDto,
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
  })
  async updateCurrentUser(@CurrentUser() user: CurrentUserData, @Body() dto: UpdateUserProfileDto) {
    return this.userService.updateCurrentUserProfile(user.id, dto);
  }

  @Patch('me')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '更新当前用户资料',
    description: '更新当前登录用户的昵称、头像和简介。'
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
    type: UserInfoDto,
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
  })
  async updateCurrentUserPatch(@CurrentUser() user: CurrentUserData, @Body() dto: UpdateUserProfileDto) {
    return this.userService.updateCurrentUserProfile(user.id, dto);
  }

  @Put('me/profile')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '更新当前用户资料（兼容端点）',
    description: '更新当前登录用户的昵称、头像和简介。兼容历史前端对 /me/profile 的调用。'
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
    type: UserInfoDto,
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
  })
  async updateCurrentUserProfileCompat(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: UpdateUserProfileDto,
  ) {
    return this.userService.updateCurrentUserProfile(user.id, dto);
  }

  @Patch('me/profile')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '更新当前用户资料（兼容端点）',
    description: '更新当前登录用户的昵称、头像和简介。兼容历史前端对 /me/profile 的调用。'
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
    type: UserInfoDto,
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
  })
  async updateCurrentUserProfileCompatPatch(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: UpdateUserProfileDto,
  ) {
    return this.userService.updateCurrentUserProfile(user.id, dto);
  }

  @Put('me/creator-info-storage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '更新实名信息保存策略',
    description:
      '更新创作者实名信息的存储策略。当前阶段该接口只切换 local_only / server_encrypted；身份字段规范化、字段顺序和 identityHash 由前端负责，后端只负责保险箱托管。完整保险箱设计见 docs/CREATOR_IDENTITY_VAULT_MINIMAL_DESIGN.md。'
  })
  @ApiResponse({
    status: 200,
    description: '更新成功',
    type: MessageResponseDto,
    example: { message: '更新成功' }
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
    example: {
      statusCode: 400,
      message: ['storageMode must be one of the following values: local_only, server_encrypted'],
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
  async updateCreatorInfoStorage(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: UpdateCreatorInfoStorageDto,
  ) {
    await this.userService.updateCreatorInfoStorageMode(user.id, dto.storageMode as any);
    return { message: '更新成功' };
  }

  @Get('me/creator-identity-vault')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '获取创作者身份保险箱状态',
    description:
      '返回当前用户创作者身份保险箱的状态元数据。当前阶段前端负责身份字段规范化、字段顺序、canonical payload 与 identityHash 生成；后端只负责保存状态、密文托管与恢复。',
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: CreatorIdentityVaultStatusDto,
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
  })
  async getCreatorIdentityVaultStatus(@CurrentUser() user: CurrentUserData) {
    return this.userService.getCreatorIdentityVaultStatus(user.id);
  }

  @Put('me/creator-identity-vault')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '创建或更新创作者身份保险箱备份',
    description:
      '上传前端已加密的保险箱密文。当前阶段前端负责身份字段规范化、字段顺序和 identityHash 计算；后端不解析 encryptedPayload 内部结构，只保存 schemaVersion、identityHash、payloadChecksum 和密文本身。',
  })
  @ApiResponse({
    status: 200,
    description: '保存成功',
    type: CreatorIdentityVaultStatusDto,
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
  })
  async upsertCreatorIdentityVault(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: UpsertCreatorIdentityVaultDto,
  ) {
    return this.userService.upsertCreatorIdentityVault(user.id, dto);
  }

  @Post('me/creator-identity-vault/recover')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '恢复创作者身份保险箱密文',
    description:
      '返回当前用户最近一次上传的加密保险箱密文，用于新设备恢复。后端仅返回密文与元数据，解密、字段顺序恢复和 identityHash 校验由前端完成。',
  })
  @ApiResponse({
    status: 200,
    description: '恢复成功',
    type: CreatorIdentityVaultRecoverDto,
  })
  @ApiResponse({
    status: 404,
    description: '未找到可恢复的创作者身份备份',
  })
  async recoverCreatorIdentityVault(@CurrentUser() user: CurrentUserData) {
    return this.userService.recoverCreatorIdentityVault(user.id);
  }

  @Delete('me/creator-identity-vault')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '删除创作者身份保险箱备份',
    description:
      '删除服务端加密备份，并将当前保存策略切回 local_only。此操作只影响服务端保险箱，不代表自动删除用户设备本地保存的身份信息。',
  })
  @ApiResponse({
    status: 200,
    description: '删除成功',
    type: MessageResponseDto,
    example: { message: '创作者身份保险箱已删除' },
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
  })
  async deleteCreatorIdentityVault(@CurrentUser() user: CurrentUserData) {
    await this.userService.deleteCreatorIdentityVault(user.id);
    return { message: '创作者身份保险箱已删除' };
  }

  @Get(':id')
  @Public()
  @ApiOperation({
    summary: '获取用户公开信息',
    description: '获取指定用户的公开资料信息，包括用户名、头像、统计数据等。不包含敏感信息如邮箱。'
  })
  @ApiParam({
    name: 'id',
    description: '用户 ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
    type: 'string',
    format: 'uuid'
  })
  @ApiResponse({
    status: 200,
    description: '获取成功',
    type: UserPublicProfileDto,
    example: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: '张三',
      avatar: 'https://example.com/avatar.jpg',
      musicCount: 10,
      certifiedCount: 5,
      followersCount: 100,
      followingCount: 50,
      createdAt: '2024-01-01T00:00:00.000Z'
    }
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
  async getUserProfile(@Param('id', ParseUUIDPipe) userId: string) {
    return this.userService.getUserProfile(userId);
  }

  @Get(':id/followers')
  @Public()
  @ApiOperation({
    summary: '获取用户粉丝列表',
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
          avatar: 'https://example.com/avatar2.jpg',
          followedAt: '2024-01-15T00:00:00.000Z'
        },
        {
          id: '660e8400-e29b-41d4-a716-446655440002',
          name: '王五',
          avatar: 'https://example.com/avatar3.jpg',
          followedAt: '2024-01-14T00:00:00.000Z'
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
  @ApiResponse({
    status: 404,
    description: '用户不存在',
    example: {
      statusCode: 404,
      message: '用户不存在',
      error: 'Not Found'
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

  @Get(':id/following')
  @Public()
  @ApiOperation({
    summary: '获取用户关注列表',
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
          id: '660e8400-e29b-41d4-a716-446655440003',
          name: '赵六',
          avatar: 'https://example.com/avatar4.jpg',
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
  @ApiResponse({
    status: 404,
    description: '用户不存在',
    example: {
      statusCode: 404,
      message: '用户不存在',
      error: 'Not Found'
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
