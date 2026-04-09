import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { normalizeLocale, SupportedLocale } from '../constants/locale.constants';

export const Locale = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): SupportedLocale => {
    const request = ctx.switchToHttp().getRequest();
    const queryLocale = request.query?.lang;
    const headerLocale = request.headers?.['accept-language'];

    return normalizeLocale(queryLocale || headerLocale);
  },
);
