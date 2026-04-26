import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CreateMusicGenerationDto } from '../dto/music.dto';
import { PresetOption } from '../entities/preset-option.entity';
import { MoodSceneCatalogService } from './mood-scene-catalog.service';
import {
  getDefaultPresetOptionSeeds,
  PresetOptionCategory,
} from '../../../common/constants/preset.constants';
import { normalizeScenePresetCode } from '../../../common/constants/emotion.constants';

type ResolvedAdvancedConfig = NonNullable<CreateMusicGenerationDto['advancedConfig']>;

interface ResolveGenerationInputResult {
  prompt: string;
  moodSceneId?: string;
  emotionTag?: string;
  scenePreset?: string;
  advancedConfig?: ResolvedAdvancedConfig;
  resolvedConfig?: Record<string, unknown>;
}

type PresetLookupMap = Record<PresetOptionCategory, Set<string>>;

@Injectable()
export class PresetResolverService {
  private readonly logger = new Logger(PresetResolverService.name);

  constructor(
    @InjectRepository(PresetOption)
    private readonly presetOptionRepository: Repository<PresetOption>,
    private readonly moodSceneCatalogService: MoodSceneCatalogService,
  ) {}

  async resolveGenerationInput(
    dto: CreateMusicGenerationDto,
  ): Promise<ResolveGenerationInputResult> {
    const mergedDto = await this.mergeMoodSceneInput(dto);
    const presetLookup = await this.loadEnabledPresetLookup([
      PresetOptionCategory.EMOTION,
      PresetOptionCategory.SCENE,
      PresetOptionCategory.STYLE,
      PresetOptionCategory.INSTRUMENT,
      PresetOptionCategory.TEMPO,
      PresetOptionCategory.WEATHER,
      PresetOptionCategory.TIME_OF_DAY,
    ]);

    const advancedConfig = mergedDto.advancedConfig || {};
    const resolvedAdvancedConfig: ResolvedAdvancedConfig = { ...advancedConfig };

    const emotionTag = this.normalizeSingleValue(
      mergedDto.emotionTag,
      PresetOptionCategory.EMOTION,
      'emotionTag',
      presetLookup,
    );
    const scenePreset = this.normalizeSingleValue(
      mergedDto.scenePreset,
      PresetOptionCategory.SCENE,
      'scenePreset',
      presetLookup,
    );

    resolvedAdvancedConfig.style = this.normalizeSingleValue(
      advancedConfig.style,
      PresetOptionCategory.STYLE,
      'advancedConfig.style',
      presetLookup,
    );
    resolvedAdvancedConfig.tempo = this.normalizeSingleValue(
      advancedConfig.tempo,
      PresetOptionCategory.TEMPO,
      'advancedConfig.tempo',
      presetLookup,
    );
    resolvedAdvancedConfig.weather = this.normalizeSingleValue(
      advancedConfig.weather,
      PresetOptionCategory.WEATHER,
      'advancedConfig.weather',
      presetLookup,
    );
    resolvedAdvancedConfig.timeOfDay = this.normalizeSingleValue(
      advancedConfig.timeOfDay,
      PresetOptionCategory.TIME_OF_DAY,
      'advancedConfig.timeOfDay',
      presetLookup,
    );
    resolvedAdvancedConfig.instruments = this.normalizeMultiValue(
      advancedConfig.instruments,
      PresetOptionCategory.INSTRUMENT,
      'advancedConfig.instruments',
      presetLookup,
    );
    resolvedAdvancedConfig.vocalStyle = this.normalizeLooseString(advancedConfig.vocalStyle);
    resolvedAdvancedConfig.key = this.normalizeLooseString(advancedConfig.key);
    resolvedAdvancedConfig.mode = this.normalizeMode(advancedConfig.mode);
    resolvedAdvancedConfig.activity = this.normalizeLooseString(advancedConfig.activity);
    resolvedAdvancedConfig.location = this.normalizeLooseString(advancedConfig.location);
    resolvedAdvancedConfig.lyricLanguage = this.normalizeLyricLanguage(advancedConfig.lyricLanguage);
    resolvedAdvancedConfig.bpm = this.normalizeBpm(advancedConfig.bpm);
    resolvedAdvancedConfig.energy = this.normalizeUnitInterval(
      advancedConfig.energy,
      'advancedConfig.energy',
    );
    resolvedAdvancedConfig.complexity = this.normalizeComplexity(advancedConfig.complexity);
    resolvedAdvancedConfig.moodWeight = this.normalizeUnitInterval(
      advancedConfig.moodWeight,
      'advancedConfig.moodWeight',
    );

    const compactedAdvancedConfig = this.compactAdvancedConfig(resolvedAdvancedConfig);
    const resolvedConfig = this.buildResolvedConfig(
      emotionTag,
      scenePreset,
      compactedAdvancedConfig,
    );

    return {
      prompt: mergedDto.prompt,
      moodSceneId: mergedDto.moodSceneId,
      emotionTag,
      scenePreset,
      advancedConfig: compactedAdvancedConfig,
      resolvedConfig,
    };
  }

  private async mergeMoodSceneInput(
    dto: CreateMusicGenerationDto,
  ): Promise<CreateMusicGenerationDto> {
    if (!dto.moodSceneId) {
      return dto;
    }

    const moodScene = await this.moodSceneCatalogService.resolveMoodScene(dto.moodSceneId);
    if (!moodScene) {
      throw new BadRequestException(`moodSceneId 无效或未启用：${dto.moodSceneId}`);
    }

    const explicitAdvancedConfig = dto.advancedConfig || {};
    const defaults = this.extractMoodSceneDefaults(moodScene.defaults);
    const hiddenMusicParams = this.extractMoodSceneMusicParams(moodScene.musicParams);
    const mergedAdvancedConfig: ResolvedAdvancedConfig = {
      ...hiddenMusicParams,
      ...defaults.advancedConfig,
      ...explicitAdvancedConfig,
    };

    if (!explicitAdvancedConfig.lyricLanguage && /[\u4e00-\u9fff]/.test(dto.prompt)) {
      mergedAdvancedConfig.lyricLanguage = 'zh';
    }

    return {
      ...dto,
      moodSceneId: moodScene.id,
      emotionTag: dto.emotionTag || defaults.emotionTag,
      scenePreset: dto.scenePreset || defaults.scenePreset,
      advancedConfig: this.compactAdvancedConfig(mergedAdvancedConfig),
    };
  }

  private async loadEnabledPresetLookup(
    categories: PresetOptionCategory[],
  ): Promise<PresetLookupMap> {
    const fallback = this.buildFallbackLookup();

    try {
      const options = await this.presetOptionRepository.find({
        where: {
          category: In(categories),
          enabled: true,
        },
        select: ['category', 'code'],
      });

      if (options.length === 0) {
        return fallback;
      }

      const lookup = this.createEmptyLookup();
      for (const option of options) {
        lookup[option.category].add(option.code);
      }

      for (const category of categories) {
        if (lookup[category].size === 0) {
          lookup[category] = fallback[category];
        }
      }

      return lookup;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to load preset options from database, using fallback: ${message}`);
      return fallback;
    }
  }

  private normalizeSingleValue(
    value: string | undefined,
    category: PresetOptionCategory,
    fieldName: string,
    presetLookup: PresetLookupMap,
  ): string | undefined {
    if (!value) {
      return undefined;
    }

    const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
    const effectiveValue =
      category === PresetOptionCategory.SCENE
        ? normalizeScenePresetCode(value) || normalized
        : normalized;
    if (!presetLookup[category].has(effectiveValue)) {
      throw new BadRequestException(`${fieldName} 无效或未启用：${value}`);
    }

    return effectiveValue;
  }

  private normalizeMultiValue(
    values: string[] | undefined,
    category: PresetOptionCategory,
    fieldName: string,
    presetLookup: PresetLookupMap,
  ): string[] | undefined {
    if (!values || values.length === 0) {
      return undefined;
    }

    const normalizedValues = values.map((value) =>
      this.normalizeSingleValue(value, category, fieldName, presetLookup),
    );

    return [...new Set(normalizedValues.filter((value): value is string => Boolean(value)))];
  }

  private extractMoodSceneDefaults(
    rawDefaults: Record<string, unknown> | undefined,
  ): {
    emotionTag?: string;
    scenePreset?: string;
    advancedConfig: ResolvedAdvancedConfig;
  } {
    const defaults = rawDefaults || {};
    const emotionTag = this.normalizeLooseString(this.readString(defaults.emotionType));
    const scenePreset = this.normalizeLooseString(this.readString(defaults.scenePreset));

    return {
      emotionTag,
      scenePreset,
      advancedConfig: this.compactAdvancedConfig({
        style: this.normalizeLooseString(this.readString(defaults.style)),
        instruments: this.readStringArray(defaults.instruments),
        tempo: this.normalizeLooseString(this.readString(defaults.tempo)),
        duration: this.readNumber(defaults.duration),
        weather: this.normalizeLooseString(this.readString(defaults.weather)),
        timeOfDay: this.normalizeLooseString(this.readString(defaults.timeOfDay)),
        activity: this.normalizeLooseString(this.readString(defaults.activity)),
        location: this.normalizeLooseString(this.readString(defaults.location)),
        lyricLanguage: this.normalizeLyricLanguage(this.readString(defaults.lyricLanguage)),
        vocalStyle: this.normalizeLooseString(this.readString(defaults.vocalStyle)),
      }) || {},
    };
  }

  private extractMoodSceneMusicParams(
    rawMusicParams: Record<string, unknown> | undefined,
  ): ResolvedAdvancedConfig {
    const musicParams = rawMusicParams || {};

    return this.compactAdvancedConfig({
      bpm: this.readNumber(musicParams.bpm),
      key: this.normalizeLooseString(this.readString(musicParams.key)),
      mode: this.normalizeMode(this.readString(musicParams.mode)),
      energy: this.readNumber(musicParams.energy),
      complexity: this.readNumber(musicParams.complexity),
      moodWeight: this.readNumber(musicParams.moodWeight),
    }) || {};
  }

  private compactAdvancedConfig(
    value: ResolvedAdvancedConfig,
  ): ResolvedAdvancedConfig | undefined {
    const entries = Object.entries(value).filter(([, item]) => item !== undefined);
    return entries.length > 0
      ? (Object.fromEntries(entries) as ResolvedAdvancedConfig)
      : undefined;
  }

  private buildResolvedConfig(
    emotionTag: string | undefined,
    scenePreset: string | undefined,
    advancedConfig: ResolvedAdvancedConfig | undefined,
  ): Record<string, unknown> | undefined {
    const resolved = {
      emotionTag,
      scenePreset,
      ...(advancedConfig || {}),
    };

    const entries = Object.entries(resolved).filter(([, value]) => value !== undefined);
    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  }

  private normalizeLooseString(value: string | undefined): string | undefined {
    const normalized = value?.trim();
    return normalized ? normalized : undefined;
  }

  private normalizeLyricLanguage(value: string | undefined): 'zh' | 'en' | undefined {
    if (!value) {
      return undefined;
    }

    if (value === 'zh' || value === 'en') {
      return value;
    }

    throw new BadRequestException('advancedConfig.lyricLanguage 仅支持 zh 或 en');
  }

  private normalizeMode(value: string | undefined): 'major' | 'minor' | undefined {
    if (!value) {
      return undefined;
    }

    const normalized = value.trim().toLowerCase();
    if (normalized === 'major' || normalized === 'minor') {
      return normalized;
    }

    throw new BadRequestException('advancedConfig.mode 仅支持 major 或 minor');
  }

  private normalizeBpm(value: number | undefined): number | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (!Number.isFinite(value) || value < 40 || value > 240) {
      throw new BadRequestException('advancedConfig.bpm 必须在 40 到 240 之间');
    }

    return Math.round(value);
  }

  private normalizeComplexity(value: number | undefined): number | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (!Number.isFinite(value) || value < 1 || value > 5) {
      throw new BadRequestException('advancedConfig.complexity 必须在 1 到 5 之间');
    }

    return Math.round(value);
  }

  private normalizeUnitInterval(
    value: number | undefined,
    fieldName: string,
  ): number | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }

    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new BadRequestException(`${fieldName} 必须在 0 到 1 之间`);
    }

    return Number(value);
  }

  private readString(value: unknown): string | undefined {
    return typeof value === 'string' ? value : undefined;
  }

  private readStringArray(value: unknown): string[] | undefined {
    if (!Array.isArray(value)) {
      return undefined;
    }

    const strings = value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);

    return strings.length > 0 ? strings : undefined;
  }

  private readNumber(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
  }

  private buildFallbackLookup(): PresetLookupMap {
    const lookup = this.createEmptyLookup();
    const seeds = getDefaultPresetOptionSeeds();

    for (const seed of seeds) {
      if (seed.enabled === false) {
        continue;
      }
      lookup[seed.category].add(seed.code);
    }

    return lookup;
  }

  private createEmptyLookup(): PresetLookupMap {
    return {
      [PresetOptionCategory.EMOTION]: new Set<string>(),
      [PresetOptionCategory.SCENE]: new Set<string>(),
      [PresetOptionCategory.STYLE]: new Set<string>(),
      [PresetOptionCategory.INSTRUMENT]: new Set<string>(),
      [PresetOptionCategory.TEMPO]: new Set<string>(),
      [PresetOptionCategory.WEATHER]: new Set<string>(),
      [PresetOptionCategory.TIME_OF_DAY]: new Set<string>(),
    };
  }
}
