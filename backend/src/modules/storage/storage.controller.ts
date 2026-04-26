import {
  Controller,
  Post,
  Get,
  Body,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Query,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
  ApiResponse,
} from '@nestjs/swagger';
import { StorageService } from './storage.service';
import { CurrentUser, CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';

const MAX_STORAGE_UPLOAD_SIZE_BYTES = 100 * 1024;
const MAX_STORAGE_UPLOAD_SIZE_LABEL = '100KB';

@ApiTags('存储')
@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('upload')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '上传文件',
    description: `上传文件到云存储（头像场景优先）。支持常见图片及常见音频格式。单文件大小限制为 ${MAX_STORAGE_UPLOAD_SIZE_LABEL}。`,
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: '要上传的文件',
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: `文件 (最大 ${MAX_STORAGE_UPLOAD_SIZE_LABEL})`,
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: '上传成功',
    example: {
      url: 'https://storage.example.com/image/2026/03/25/example.jpg',
      key: 'images/2026/03/25/example.jpg',
      cdnUrl: 'https://storage.example.com/image/2026/03/25/example.jpg',
    },
  })
  @ApiResponse({
    status: 400,
    description: '文件类型不支持或文件过大',
    example: {
      statusCode: 400,
      message: '文件类型不支持或文件过大',
      error: 'Bad Request',
    }
  })
  @ApiResponse({
    status: 401,
    description: '未授权',
    example: {
      statusCode: 401,
      message: 'Unauthorized',
      error: 'Unauthorized',
    }
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_STORAGE_UPLOAD_SIZE_BYTES,
      },
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: CurrentUserData,
  ) {
    if (!file) {
      throw new BadRequestException('未检测到上传文件');
    }

    if (file.size > MAX_STORAGE_UPLOAD_SIZE_BYTES) {
      throw new BadRequestException(
        `文件大小不能超过${MAX_STORAGE_UPLOAD_SIZE_LABEL}`,
      );
    }

    const result = await this.storageService.uploadAudio(
      file.buffer,
      file.originalname,
      file.mimetype,
    );

    return result;
  }

  @Post('presigned-url')
  @ApiBearerAuth()
  @ApiOperation({
    summary: '获取预签名上传 URL',
    description: '获取一个预签名的上传 URL，客户端可以直接使用该 URL 上传文件到云存储，无需通过服务器中转。预签名 URL 有效期为 1 小时。'
  })
  @ApiResponse({
    status: 200,
    description: '获取预签名 URL 成功',
    example: {
      uploadUrl: 'https://storage.example.com/presigned/upload?signature=xxx&expires=xxx',
      key: 'audio/2026/03/25/example.mp3',
      expiresAt: '2024-01-15T01:00:00.000Z'
    }
  })
  @ApiResponse({
    status: 400,
    description: '请求参数错误',
    example: {
      statusCode: 400,
      message: '不支持的文件类型',
      error: 'Bad Request'
    }
  })
  async getPresignedUrl(
    @Body() body: { filename: string; contentType: string },
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.storageService.generatePresignedUploadUrl(
      body.filename,
      body.contentType,
    );
  }

  @Public()
  @Get('view')
  @ApiOperation({
    summary: '获取可访问文件 URL（读视图）',
    description:
      '输入对象 key 或完整 URL，返回可直接访问的文件地址。若对象为私有对象，会返回签名 URL；否则原样返回。',
  })
  @ApiResponse({
    status: 302,
    description: '重定向到可访问文件地址',
  })
  @ApiResponse({
    status: 400,
    description: '参数错误',
    example: {
      statusCode: 400,
      message: 'url 或 key 不能为空',
      error: 'Bad Request',
    },
  })
  async getReadableFileUrl(
    @Query('key') key?: string,
    @Query('url') url?: string,
    @Query('expiresIn') expiresIn?: string,
    @Res() res?: Response,
  ) {
    const normalizedExpiresIn = expiresIn
      ? Number(expiresIn)
      : undefined;

    const targetUrl = await this.storageService.getReadableUrl(
      key,
      url,
      Number.isFinite(normalizedExpiresIn) && (normalizedExpiresIn as number) > 0
        ? normalizedExpiresIn
        : undefined,
    );

    if (!res) {
      return { url: targetUrl };
    }

    return res.redirect(302, targetUrl);
  }

  @Public()
  @Get('proxy')
  @ApiOperation({
    summary: '代理获取文件内容',
    description:
      '通过服务端代理获取文件内容并直接返回，避免浏览器端 CORS 问题。适用于 html-to-image 等需要直接读取文件数据的场景。',
  })
  @ApiResponse({
    status: 200,
    description: '文件内容',
  })
  @ApiResponse({
    status: 404,
    description: '文件不存在',
  })
  async proxyFile(
    @Query('url') url?: string,
    @Query('key') key?: string,
    @Res() res?: Response,
  ) {
    const result = await this.storageService.getFileBuffer(key, url);

    if (!result) {
      return res?.status(404).json({ statusCode: 404, message: '文件不存在' });
    }

    res?.setHeader('Content-Type', result.contentType);
    res?.setHeader('Cache-Control', 'public, max-age=3600');
    return res?.send(result.buffer);
  }
}
