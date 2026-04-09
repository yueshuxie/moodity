import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  DEFAULT_PRESET_MANIFEST,
  getDefaultPresetOptionSeeds,
  PRESET_MANIFEST_SCOPE,
  PresetOptionCategory,
  PresetOptionSeed,
} from '../../../common/constants/preset.constants';
import { DEFAULT_THEME } from '../../../common/constants/emotion.constants';
import { DEFAULT_LOCALE, SupportedLocale } from '../../../common/constants/locale.constants';
import { ConfigManifest } from '../entities/config-manifest.entity';
import { PresetOption } from '../entities/preset-option.entity';

interface PresetEmotionItem {
  id: string;
  code: string;
  label: string;
  order: number;
  enabled: boolean;
  themeConfig: {
    themeId: string;
    themeVersion: number;
    primaryColor: string;
    secondaryColor: string;
    gradientDirection: string;
    particleType: string;
  };
}

interface PresetSceneItem {
  id: string;
  code: string;
  label: string;
  order: number;
  enabled: boolean;
  icon?: string;
}

interface PresetOptionItem {
  id: string;
  code: string;
  label: string;
  order: number;
  enabled: boolean;
  icon?: string;
  metadata?: Record<string, unknown>;
}

interface PresetCatalogPayload {
  version: string;
  minAppVersion: string;
  lastUpdated: string;
  locale: SupportedLocale;
  emotions: PresetEmotionItem[];
  scenes: PresetSceneItem[];
  styles: PresetOptionItem[];
  instruments: PresetOptionItem[];
  tempos: PresetOptionItem[];
}

@Injectable()
export class PresetCatalogService {
  private readonly logger = new Logger(PresetCatalogService.name);

  constructor(
    @InjectRepository(ConfigManifest)
    private readonly configManifestRepository: Repository<ConfigManifest>,
    @InjectRepository(PresetOption)
    private readonly presetOptionRepository: Repository<PresetOption>,
  ) {}

  async getPresetsMetadata(
    locale: SupportedLocale = DEFAULT_LOCALE,
  ): Promise<PresetCatalogPayload> {
    try {
      const [manifest, presetOptions] = await Promise.all([
        this.configManifestRepository.findOne({
          where: { scope: PRESET_MANIFEST_SCOPE },
        }),
        this.presetOptionRepository.find({
          where: {
            category: In([
              PresetOptionCategory.EMOTION,
              PresetOptionCategory.SCENE,
              PresetOptionCategory.STYLE,
              PresetOptionCategory.INSTRUMENT,
              PresetOptionCategory.TEMPO,
            ]),
          },
          relations: ['locales'],
          order: {
            category: 'ASC',
            displayOrder: 'ASC',
            createdAt: 'ASC',
          },
        }),
      ]);

      if (presetOptions.length === 0) {
        return this.buildFallbackCatalog(locale);
      }

      const grouped = this.groupPresetOptions(presetOptions);
      const fallbackGrouped = this.groupPresetSeeds(getDefaultPresetOptionSeeds());

      return {
        version: manifest?.version || DEFAULT_PRESET_MANIFEST.version,
        minAppVersion: manifest?.minAppVersion || DEFAULT_PRESET_MANIFEST.minAppVersion,
        lastUpdated: manifest?.updatedAt?.toISOString() || DEFAULT_PRESET_MANIFEST.lastUpdated,
        locale,
        emotions: this.mapEmotionOptions(
          grouped[PresetOptionCategory.EMOTION],
          locale,
          fallbackGrouped[PresetOptionCategory.EMOTION],
        ),
        scenes: this.mapSceneOptions(
          grouped[PresetOptionCategory.SCENE],
          locale,
          fallbackGrouped[PresetOptionCategory.SCENE],
        ),
        styles: this.mapGenericOptions(
          grouped[PresetOptionCategory.STYLE],
          locale,
          fallbackGrouped[PresetOptionCategory.STYLE],
        ),
        instruments: this.mapGenericOptions(
          grouped[PresetOptionCategory.INSTRUMENT],
          locale,
          fallbackGrouped[PresetOptionCategory.INSTRUMENT],
        ),
        tempos: this.mapGenericOptions(
          grouped[PresetOptionCategory.TEMPO],
          locale,
          fallbackGrouped[PresetOptionCategory.TEMPO],
        ),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Preset catalog unavailable, using fallback constants: ${message}`);
      return this.buildFallbackCatalog(locale);
    }
  }

  async getEmotionMetadata(locale: SupportedLocale = DEFAULT_LOCALE) {
    const catalog = await this.getPresetsMetadata(locale);

    return {
      locale,
      items: catalog.emotions.map((emotion) => ({
        emotionType: emotion.code,
        emotionLabel: emotion.label,
        themeConfig: emotion.themeConfig,
      })),
    };
  }

  async getSceneMetadata(locale: SupportedLocale = DEFAULT_LOCALE) {
    const catalog = await this.getPresetsMetadata(locale);

    return {
      locale,
      items: catalog.scenes.map((scene) => ({
        scenePreset: scene.code,
        sceneLabel: scene.label,
      })),
    };
  }

  private buildFallbackCatalog(locale: SupportedLocale): PresetCatalogPayload {
    const grouped = this.groupPresetSeeds(getDefaultPresetOptionSeeds());

    return {
      version: DEFAULT_PRESET_MANIFEST.version,
      minAppVersion: DEFAULT_PRESET_MANIFEST.minAppVersion,
      lastUpdated: DEFAULT_PRESET_MANIFEST.lastUpdated,
      locale,
      emotions: this.mapEmotionOptions([], locale, grouped[PresetOptionCategory.EMOTION]),
      scenes: this.mapSceneOptions([], locale, grouped[PresetOptionCategory.SCENE]),
      styles: this.mapGenericOptions([], locale, grouped[PresetOptionCategory.STYLE]),
      instruments: this.mapGenericOptions([], locale, grouped[PresetOptionCategory.INSTRUMENT]),
      tempos: this.mapGenericOptions([], locale, grouped[PresetOptionCategory.TEMPO]),
    };
  }

  private groupPresetOptions(presetOptions: PresetOption[]) {
    return presetOptions.reduce<Record<PresetOptionCategory, PresetOption[]>>(
      (grouped, option) => {
        grouped[option.category].push(option);
        return grouped;
      },
      {
        [PresetOptionCategory.EMOTION]: [],
        [PresetOptionCategory.SCENE]: [],
        [PresetOptionCategory.STYLE]: [],
        [PresetOptionCategory.INSTRUMENT]: [],
        [PresetOptionCategory.TEMPO]: [],
        [PresetOptionCategory.WEATHER]: [],
        [PresetOptionCategory.TIME_OF_DAY]: [],
      },
    );
  }

  private groupPresetSeeds(seeds: PresetOptionSeed[]) {
    return seeds.reduce<Record<PresetOptionCategory, PresetOptionSeed[]>>(
      (grouped, seed) => {
        grouped[seed.category].push(seed);
        return grouped;
      },
      {
        [PresetOptionCategory.EMOTION]: [],
        [PresetOptionCategory.SCENE]: [],
        [PresetOptionCategory.STYLE]: [],
        [PresetOptionCategory.INSTRUMENT]: [],
        [PresetOptionCategory.TEMPO]: [],
        [PresetOptionCategory.WEATHER]: [],
        [PresetOptionCategory.TIME_OF_DAY]: [],
      },
    );
  }

  private mapEmotionOptions(
    options: PresetOption[],
    locale: SupportedLocale,
    fallbackSeeds: PresetOptionSeed[],
  ): PresetEmotionItem[] {
    if (options.length === 0) {
      return fallbackSeeds.map((seed) => ({
        id: `${seed.category}-${seed.code}`,
        code: seed.code,
        label: seed.labels[locale] || seed.labels[DEFAULT_LOCALE],
        order: seed.displayOrder,
        enabled: seed.enabled ?? true,
        themeConfig: {
          themeId: seed.themeId || `emotion-${seed.code}`,
          themeVersion: seed.themeVersion || 1,
          primaryColor: seed.primaryColor || DEFAULT_THEME.primaryColor,
          secondaryColor: seed.secondaryColor || DEFAULT_THEME.secondaryColor,
          gradientDirection: seed.gradientDirection || DEFAULT_THEME.gradientDirection,
          particleType: seed.particleType || 'default',
        },
      }));
    }

    return options
      .filter((option) => option.enabled)
      .map((option) => {
        const label = this.getLocalizedLabel(option, locale);

        return {
          id: option.id,
          code: option.code,
          label,
          order: option.displayOrder,
          enabled: option.enabled,
          themeConfig: {
            themeId: option.themeId || `emotion-${option.code}`,
            themeVersion: option.themeVersion || 1,
            primaryColor: option.primaryColor || DEFAULT_THEME.primaryColor,
            secondaryColor: option.secondaryColor || DEFAULT_THEME.secondaryColor,
            gradientDirection: option.gradientDirection || DEFAULT_THEME.gradientDirection,
            particleType: option.particleType || 'default',
          },
        };
      });
  }

  private mapSceneOptions(
    options: PresetOption[],
    locale: SupportedLocale,
    fallbackSeeds: PresetOptionSeed[],
  ): PresetSceneItem[] {
    if (options.length === 0) {
      return fallbackSeeds
        .filter((seed) => seed.enabled ?? true)
        .map((seed) => ({
          id: `${seed.category}-${seed.code}`,
          code: seed.code,
          label: seed.labels[locale] || seed.labels[DEFAULT_LOCALE],
          order: seed.displayOrder,
          enabled: seed.enabled ?? true,
          icon: seed.icon,
        }));
    }

    return options
      .filter((option) => option.enabled)
      .map((option) => ({
        id: option.id,
        code: option.code,
        label: this.getLocalizedLabel(option, locale),
        order: option.displayOrder,
        enabled: option.enabled,
        icon: option.icon || undefined,
      }));
  }

  private mapGenericOptions(
    options: PresetOption[],
    locale: SupportedLocale,
    fallbackSeeds: PresetOptionSeed[],
  ): PresetOptionItem[] {
    if (options.length === 0) {
      return fallbackSeeds
        .filter((seed) => seed.enabled ?? true)
        .map((seed) => ({
          id: `${seed.category}-${seed.code}`,
          code: seed.code,
          label: seed.labels[locale] || seed.labels[DEFAULT_LOCALE],
          order: seed.displayOrder,
          enabled: seed.enabled ?? true,
          icon: seed.icon,
          metadata: seed.metadata,
        }));
    }

    return options
      .filter((option) => option.enabled)
      .map((option) => ({
        id: option.id,
        code: option.code,
        label: this.getLocalizedLabel(option, locale),
        order: option.displayOrder,
        enabled: option.enabled,
        icon: option.icon || undefined,
        metadata:
          option.metadata && Object.keys(option.metadata).length > 0 ? option.metadata : undefined,
      }));
  }

  private getLocalizedLabel(option: PresetOption, locale: SupportedLocale): string {
    return (
      option.locales?.find((item) => item.locale === locale)?.label ||
      option.locales?.find((item) => item.locale === DEFAULT_LOCALE)?.label ||
      option.locales?.[0]?.label ||
      option.code
    );
  }
}
