import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupportedLocale } from '../../common/constants/locale.constants';
import { MusicService } from './music.service';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return escapeHtml(value);
}

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

function buildDirectionVector(direction?: string) {
  switch ((direction || '').trim()) {
    case '45deg':
      return { x1: '0%', y1: '100%', x2: '100%', y2: '0%' };
    case '90deg':
      return { x1: '0%', y1: '0%', x2: '100%', y2: '0%' };
    case '180deg':
      return { x1: '50%', y1: '0%', x2: '50%', y2: '100%' };
    default:
      return { x1: '0%', y1: '0%', x2: '100%', y2: '100%' };
  }
}

@Injectable()
export class SharePreviewService {
  constructor(
    private readonly musicService: MusicService,
    private readonly configService: ConfigService,
  ) {}

  async renderPreviewPage(
    shareToken: string,
    locale: SupportedLocale,
    requestOrigin?: string,
  ): Promise<string> {
    const shareBaseUrl = this.resolveShareBaseUrl(requestOrigin);
    const preview = await this.musicService.getSharePreviewData(shareToken, locale, shareBaseUrl);
    const imageUrl = `${preview.shareUrl}/og?v=${preview.updatedAt.getTime()}`;

    return this.buildPreviewPageHtml(
      preview,
      locale,
      preview.shareUrl,
      imageUrl,
      preview.redirectUrl,
    );
  }

  async renderMetadataPageForPublicShare(
    shareToken: string,
    locale: SupportedLocale,
    requestOrigin?: string,
  ): Promise<string> {
    const shareBaseUrl = this.resolveShareBaseUrl(requestOrigin);
    const preview = await this.musicService.getSharePreviewData(shareToken, locale, shareBaseUrl);
    const publicShareUrl = this.musicService.buildFrontendShareUrl(shareToken);
    const publicImageUrl = `${publicShareUrl.replace(/\/$/, '')}/og?v=${preview.updatedAt.getTime()}`;

    return this.buildPreviewPageHtml(
      preview,
      locale,
      publicShareUrl,
      publicImageUrl,
      publicShareUrl,
    );
  }

  private buildPreviewPageHtml(
    preview: Awaited<ReturnType<MusicService['getSharePreviewData']>>,
    locale: SupportedLocale,
    shareUrl: string,
    imageUrl: string,
    redirectUrl: string,
  ): string {
    const pageTitle = `${preview.title} | Moodity`;
    const badgeText = [preview.emotionLabel, preview.sceneLabel].filter(Boolean).join(' · ');
    const description = truncate(
      [badgeText, preview.description].filter(Boolean).join('｜') || '来自 Moodity 的情绪音乐分享',
      120,
    );
    const themeColor = preview.themeConfig.primaryColor;

    return `<!DOCTYPE html>
<html lang="${locale}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(pageTitle)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="noindex, nofollow" />
    <meta name="theme-color" content="${escapeHtml(themeColor)}" />
    <link rel="canonical" href="${escapeHtml(shareUrl)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Moodity" />
    <meta property="og:url" content="${escapeHtml(shareUrl)}" />
    <meta property="og:title" content="${escapeHtml(pageTitle)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${escapeHtml(imageUrl)}" />
    <meta property="og:image:type" content="image/svg+xml" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(`${preview.title} 的情绪分享卡片`)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(imageUrl)}" />
    <style>
      :root {
        --primary: ${preview.themeConfig.primaryColor};
        --secondary: ${preview.themeConfig.secondaryColor};
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #fff;
        background:
          radial-gradient(circle at 20% 20%, rgba(255,255,255,0.18), transparent 26%),
          radial-gradient(circle at 78% 18%, rgba(255,255,255,0.12), transparent 22%),
          linear-gradient(${preview.themeConfig.gradientDirection || '135deg'}, var(--primary), var(--secondary));
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .shell {
        width: min(92vw, 460px);
        padding: 28px;
        border-radius: 28px;
        background: rgba(8, 10, 20, 0.18);
        border: 1px solid rgba(255,255,255,0.18);
        backdrop-filter: blur(14px);
        box-shadow: 0 30px 80px rgba(0,0,0,0.24);
      }
      .eyebrow {
        display: inline-flex;
        padding: 8px 12px;
        border-radius: 999px;
        background: rgba(255,255,255,0.18);
        font-size: 12px;
        letter-spacing: 0.08em;
      }
      h1 {
        margin: 18px 0 10px;
        font-size: clamp(28px, 5vw, 38px);
        line-height: 1.1;
      }
      .meta {
        margin: 0;
        color: rgba(255,255,255,0.88);
        font-size: 14px;
      }
      .desc {
        margin: 18px 0 22px;
        color: rgba(255,255,255,0.92);
        line-height: 1.6;
      }
      .wave {
        height: 72px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        margin: 20px 0 24px;
      }
      .bar {
        width: 6px;
        border-radius: 999px;
        background: rgba(255,255,255,0.88);
        animation: pulse 1.2s ease-in-out infinite;
      }
      .bar:nth-child(1) { height: 18px; animation-delay: 0s; }
      .bar:nth-child(2) { height: 34px; animation-delay: 0.08s; }
      .bar:nth-child(3) { height: 54px; animation-delay: 0.16s; }
      .bar:nth-child(4) { height: 38px; animation-delay: 0.24s; }
      .bar:nth-child(5) { height: 20px; animation-delay: 0.32s; }
      .actions {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 48px;
        padding: 0 18px;
        border-radius: 999px;
        background: rgba(255,255,255,0.92);
        color: #111827;
        text-decoration: none;
        font-weight: 600;
      }
      .hint {
        color: rgba(255,255,255,0.82);
        font-size: 13px;
      }
      @keyframes pulse {
        0%, 100% { transform: scaleY(0.58); opacity: 0.66; }
        50% { transform: scaleY(1); opacity: 1; }
      }
    </style>
  </head>
  <body>
    <main class="shell">
      <div class="eyebrow">MOODITY SHARE</div>
      <h1>${escapeHtml(preview.title)}</h1>
      <p class="meta">${escapeHtml(preview.authorName)}${badgeText ? ` · ${escapeHtml(badgeText)}` : ''}</p>
      <p class="desc">${escapeHtml(preview.description)}</p>
      <div class="wave" aria-hidden="true">
        <span class="bar"></span>
        <span class="bar"></span>
        <span class="bar"></span>
        <span class="bar"></span>
        <span class="bar"></span>
      </div>
      <div class="actions">
        <a class="button" href="${escapeHtml(redirectUrl)}">打开作品</a>
        <span class="hint">正在为你打开完整播放页…</span>
      </div>
    </main>
    <script>
      setTimeout(function () {
        window.location.replace(${JSON.stringify(redirectUrl)});
      }, 700);
    </script>
  </body>
</html>`;
  }

  async renderPreviewImage(
    shareToken: string,
    locale: SupportedLocale,
    requestOrigin?: string,
  ): Promise<string> {
    const shareBaseUrl = this.resolveShareBaseUrl(requestOrigin);
    const preview = await this.musicService.getSharePreviewData(shareToken, locale, shareBaseUrl);
    const { x1, y1, x2, y2 } = buildDirectionVector(preview.themeConfig.gradientDirection);
    const badgeText = [preview.emotionLabel, preview.sceneLabel].filter(Boolean).join(' · ');
    const description = truncate(preview.description, 44);
    const authorLine = `By ${preview.authorName}`;

    const bars = Array.from({ length: 18 }, (_, index) => {
      const heights = [28, 42, 66, 78, 92, 84, 58, 36, 26];
      const mirroredIndex = index <= 8 ? index : 17 - index;
      const height = heights[mirroredIndex];
      const x = 448 + index * 20;
      const y = 450 - height;
      return `<rect x="${x}" y="${y}" width="12" height="${height}" rx="6" fill="rgba(255,255,255,0.86)" />`;
    }).join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escapeXml(preview.title)}">
  <defs>
    <linearGradient id="bg" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
      <stop offset="0%" stop-color="${escapeXml(preview.themeConfig.primaryColor)}" />
      <stop offset="100%" stop-color="${escapeXml(preview.themeConfig.secondaryColor)}" />
    </linearGradient>
    <filter id="blur"><feGaussianBlur stdDeviation="36" /></filter>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" />
  <circle cx="188" cy="136" r="112" fill="rgba(255,255,255,0.15)" filter="url(#blur)" />
  <circle cx="1022" cy="122" r="96" fill="rgba(255,255,255,0.12)" filter="url(#blur)" />
  <circle cx="1010" cy="540" r="120" fill="rgba(15,23,42,0.18)" filter="url(#blur)" />
  <rect x="58" y="54" width="1084" height="522" rx="36" fill="rgba(7,10,22,0.16)" stroke="rgba(255,255,255,0.18)" />
  <text x="96" y="118" fill="rgba(255,255,255,0.78)" font-size="22" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" letter-spacing="3">MOODITY SHARE</text>
  <text x="96" y="230" fill="#FFFFFF" font-size="66" font-weight="700" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">${escapeXml(truncate(preview.title, 20))}</text>
  <text x="96" y="284" fill="rgba(255,255,255,0.86)" font-size="28" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">${escapeXml(authorLine)}</text>
  ${badgeText ? `<text x="96" y="336" fill="rgba(255,255,255,0.90)" font-size="30" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">${escapeXml(badgeText)}</text>` : ''}
  <text x="96" y="402" fill="rgba(255,255,255,0.94)" font-size="30" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">${escapeXml(description)}</text>
  <rect x="96" y="470" width="248" height="58" rx="29" fill="rgba(255,255,255,0.18)" />
  <text x="126" y="508" fill="#FFFFFF" font-size="24" font-weight="600" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif">Listen on Moodity</text>
  ${bars}
</svg>`;
  }

  private resolveShareBaseUrl(requestOrigin?: string): string | undefined {
    const configured = this.configService.get<string>('SHARE_BASE_URL')?.trim();
    if (configured) {
      return configured;
    }

    if (requestOrigin?.trim()) {
      return requestOrigin;
    }

    return undefined;
  }
}
