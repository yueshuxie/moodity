import {
  Controller,
  Get,
  Param,
  Req,
  Res,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { Locale } from '../../common/decorators/locale.decorator';
import { SupportedLocale } from '../../common/constants/locale.constants';
import { SharePreviewService } from './share-preview.service';

function resolveRequestOrigin(request: Request): string | undefined {
  const forwardedProto = request.headers['x-forwarded-proto'];
  const forwardedHost = request.headers['x-forwarded-host'];
  const protocol = Array.isArray(forwardedProto)
    ? forwardedProto[0]
    : (forwardedProto?.split(',')[0]?.trim() || request.protocol);
  const host = Array.isArray(forwardedHost)
    ? forwardedHost[0]
    : (forwardedHost?.split(',')[0]?.trim() || request.get('host'));

  if (!host) {
    return undefined;
  }

  return `${protocol || 'https'}://${host}`;
}

@Public()
@Controller('meta/share')
export class ShareMetadataController {
  constructor(
    private readonly sharePreviewService: SharePreviewService,
  ) {}

  @Get(':token')
  async renderMetadataPage(
    @Param('token') shareToken: string,
    @Locale() locale: SupportedLocale,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const html = await this.sharePreviewService.renderMetadataPageForPublicShare(
      shareToken,
      locale,
      resolveRequestOrigin(request),
    );

    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.setHeader('Cache-Control', 'public, max-age=300');
    response.send(html);
  }

  @Get(':token/og')
  async renderMetadataImage(
    @Param('token') shareToken: string,
    @Locale() locale: SupportedLocale,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const image = await this.sharePreviewService.renderPreviewImage(
      shareToken,
      locale,
      resolveRequestOrigin(request),
    );

    response.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    response.setHeader('Cache-Control', 'public, max-age=3600');
    response.send(image);
  }
}
