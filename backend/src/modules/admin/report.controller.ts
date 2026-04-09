import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { MessageResponseDto } from '../../common/dto/response.dto';
import { AdminService } from './admin.service';
import { CreateReportDto, MyReportQueryDto } from './dto/report.dto';

@ApiTags('举报')
@Controller('reports')
@ApiBearerAuth()
export class ReportController {
  constructor(private readonly adminService: AdminService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: '提交举报',
    description: '用户对音乐或用户发起举报。相同用户对相同目标的 pending/reviewing 举报不允许重复提交。',
  })
  @ApiResponse({
    status: 201,
    description: '举报提交成功',
    type: MessageResponseDto,
    example: {
      id: '770e8400-e29b-41d4-a716-446655440000',
      status: 'pending',
      message: '举报已提交',
    },
  })
  async createReport(
    @CurrentUser() user: CurrentUserData,
    @Body() dto: CreateReportDto,
  ) {
    return this.adminService.createReport({
      reporterId: user.id,
      targetType: dto.targetType,
      targetId: dto.targetId,
      reason: dto.reason,
      description: dto.description,
    });
  }

  @Get('my')
  @ApiOperation({
    summary: '查询我的举报记录',
    description: '获取当前登录用户提交的举报历史。',
  })
  async getMyReports(
    @CurrentUser() user: CurrentUserData,
    @Query() query: MyReportQueryDto,
  ) {
    return this.adminService.getMyReports({
      reporterId: user.id,
      page: query.page || 1,
      pageSize: query.pageSize || 20,
    });
  }
}
