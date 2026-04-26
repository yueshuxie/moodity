import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  DEFAULT_MOOD_SCENE_MANIFEST,
  DEFAULT_MOOD_SCENE_SEEDS,
  MOOD_SCENE_MANIFEST_SCOPE,
} from '../../../common/constants/mood-scene.constants';
import { DEFAULT_LOCALE, SupportedLocale } from '../../../common/constants/locale.constants';
import { ConfigManifest } from '../entities/config-manifest.entity';
import { MoodScene } from '../entities/mood-scene.entity';

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface MoodSceneMetadataItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  emoji?: string;
  order: number;
  enabled: boolean;
  defaults: Record<string, unknown>;
}

interface MoodSceneMetadataPayload {
  version: string;
  minAppVersion: string;
  lastUpdated: string;
  locale: SupportedLocale;
  items: MoodSceneMetadataItem[];
}

export interface ResolvedMoodSceneConfig {
  id: string;
  code: string;
  defaults: Record<string, unknown>;
  musicParams: Record<string, unknown>;
  metadata: Record<string, unknown>;
  source: 'database' | 'fallback';
}

@Injectable()
export class MoodSceneCatalogService {
  private readonly logger = new Logger(MoodSceneCatalogService.name);

  constructor(
    @InjectRepository(ConfigManifest)
    private readonly configManifestRepository: Repository<ConfigManifest>,
    @InjectRepository(MoodScene)
    private readonly moodSceneRepository: Repository<MoodScene>,
  ) {}

  async getMoodScenesMetadata(
    locale: SupportedLocale = DEFAULT_LOCALE,
  ): Promise<MoodSceneMetadataPayload> {
    try {
      const [manifest, moodScenes] = await Promise.all([
        this.configManifestRepository.findOne({
          where: { scope: MOOD_SCENE_MANIFEST_SCOPE },
        }),
        this.moodSceneRepository.find({
          relations: ['locales'],
          order: {
            displayOrder: 'ASC',
            createdAt: 'ASC',
          },
        }),
      ]);

      if (moodScenes.length === 0) {
        return this.buildFallbackPayload(locale);
      }

      return {
        version: manifest?.version || DEFAULT_MOOD_SCENE_MANIFEST.version,
        minAppVersion: manifest?.minAppVersion || DEFAULT_MOOD_SCENE_MANIFEST.minAppVersion,
        lastUpdated: manifest?.updatedAt?.toISOString() || DEFAULT_MOOD_SCENE_MANIFEST.lastUpdated,
        locale,
        items: moodScenes
          .filter((item) => item.enabled)
          .map((item) => ({
            id: item.id,
            code: item.code,
            name:
              item.locales?.find((localeItem) => localeItem.locale === locale)?.name ||
              item.locales?.find((localeItem) => localeItem.locale === DEFAULT_LOCALE)?.name ||
              item.locales?.[0]?.name ||
              item.code,
            description:
              item.locales?.find((localeItem) => localeItem.locale === locale)?.description ||
              item.locales?.find((localeItem) => localeItem.locale === DEFAULT_LOCALE)?.description ||
              item.locales?.[0]?.description ||
              undefined,
            emoji: item.emoji || undefined,
            order: item.displayOrder,
            enabled: item.enabled,
            defaults: item.defaults || {},
          })),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Mood scene catalog unavailable, using fallback constants: ${message}`);
      return this.buildFallbackPayload(locale);
    }
  }

  async resolveMoodScene(
    identifier?: string,
    options?: { includeDisabled?: boolean },
  ): Promise<ResolvedMoodSceneConfig | null> {
    if (!identifier?.trim()) {
      return null;
    }

    const normalizedIdentifier = identifier.trim();
    const isUuidIdentifier = UUID_V4_PATTERN.test(normalizedIdentifier);
    const includeDisabled = options?.includeDisabled === true;

    try {
      const query = this.moodSceneRepository.createQueryBuilder('moodScene');

      if (isUuidIdentifier) {
        query.where('(moodScene.id = :idIdentifier OR moodScene.code = :codeIdentifier)', {
          idIdentifier: normalizedIdentifier,
          codeIdentifier: normalizedIdentifier,
        });
      } else {
        query.where('moodScene.code = :identifier', {
          identifier: normalizedIdentifier,
        });
      }

      if (!includeDisabled) {
        query.andWhere('moodScene.enabled = :enabled', { enabled: true });
      }

      const moodScene = await query.getOne();

      if (moodScene) {
        return {
          id: moodScene.id,
          code: moodScene.code,
          defaults: moodScene.defaults || {},
          musicParams: moodScene.musicParams || {},
          metadata: moodScene.metadata || {},
          source: 'database',
        };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to resolve mood scene from database, using fallback constants: ${message}`);
    }

    const fallback = DEFAULT_MOOD_SCENE_SEEDS.find(
      (item) =>
        item.enabled !== false &&
        (item.code === normalizedIdentifier || item.code === identifier),
    );

    if (!fallback) {
      return null;
    }

    return {
      id: fallback.code,
      code: fallback.code,
      defaults: fallback.defaults,
      musicParams: fallback.musicParams || {},
      metadata: fallback.metadata || {},
      source: 'fallback',
    };
  }

  private buildFallbackPayload(locale: SupportedLocale): MoodSceneMetadataPayload {
    return {
      version: DEFAULT_MOOD_SCENE_MANIFEST.version,
      minAppVersion: DEFAULT_MOOD_SCENE_MANIFEST.minAppVersion,
      lastUpdated: DEFAULT_MOOD_SCENE_MANIFEST.lastUpdated,
      locale,
      items: DEFAULT_MOOD_SCENE_SEEDS.filter((item) => item.enabled !== false).map((item) => ({
        id: item.code,
        code: item.code,
        name: item.names[locale] || item.names[DEFAULT_LOCALE],
        description: item.descriptions[locale] || item.descriptions[DEFAULT_LOCALE],
        emoji: item.emoji,
        order: item.displayOrder,
        enabled: item.enabled ?? true,
        defaults: item.defaults,
      })),
    };
  }
}
