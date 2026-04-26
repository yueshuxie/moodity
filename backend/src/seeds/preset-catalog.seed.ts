import { DataSource, In } from 'typeorm';
import {
  DEFAULT_PRESET_MANIFEST,
  getDefaultPresetOptionSeeds,
  PresetOptionCategory,
  PRESET_MANIFEST_SCOPE,
} from '../common/constants/preset.constants';
import { DEPRECATED_SCENE_PRESET_CODES } from '../common/constants/emotion.constants';
import { SupportedLocale } from '../common/constants/locale.constants';
import { ConfigManifest } from '../modules/music/entities/config-manifest.entity';
import { PresetOption } from '../modules/music/entities/preset-option.entity';
import { PresetOptionLocale } from '../modules/music/entities/preset-option-locale.entity';

export async function seedPresetCatalog(dataSource: DataSource): Promise<void> {
  const manifestRepository = dataSource.getRepository(ConfigManifest);
  const presetOptionRepository = dataSource.getRepository(PresetOption);
  const localeRepository = dataSource.getRepository(PresetOptionLocale);

  await manifestRepository.save(
    manifestRepository.create({
      scope: PRESET_MANIFEST_SCOPE,
      version: DEFAULT_PRESET_MANIFEST.version,
      minAppVersion: DEFAULT_PRESET_MANIFEST.minAppVersion,
    }),
  );

  for (const seed of getDefaultPresetOptionSeeds()) {
    let presetOption = await presetOptionRepository.findOne({
      where: {
        category: seed.category,
        code: seed.code,
      },
    });

    if (!presetOption) {
      presetOption = presetOptionRepository.create({
        category: seed.category,
        code: seed.code,
      });
    }

    presetOption.enabled = seed.enabled ?? true;
    presetOption.displayOrder = seed.displayOrder;
    presetOption.icon = seed.icon || null;
    presetOption.themeId = seed.themeId || null;
    presetOption.themeVersion = seed.themeVersion ?? null;
    presetOption.primaryColor = seed.primaryColor || null;
    presetOption.secondaryColor = seed.secondaryColor || null;
    presetOption.gradientDirection = seed.gradientDirection || null;
    presetOption.particleType = seed.particleType || null;
    presetOption.metadata = seed.metadata || {};

    presetOption = await presetOptionRepository.save(presetOption);

    for (const [locale, label] of Object.entries(seed.labels) as [SupportedLocale, string][]) {
      let localeRecord = await localeRepository.findOne({
        where: {
          presetOptionId: presetOption.id,
          locale,
        },
      });

      if (!localeRecord) {
        localeRecord = localeRepository.create({
          presetOptionId: presetOption.id,
          locale,
        });
      }

      localeRecord.label = label;
      localeRecord.shortLabel = null;
      localeRecord.description = null;

      await localeRepository.save(localeRecord);
    }
  }

  if (DEPRECATED_SCENE_PRESET_CODES.length > 0) {
    await presetOptionRepository.update(
      {
        category: PresetOptionCategory.SCENE,
        code: In([...DEPRECATED_SCENE_PRESET_CODES]),
      },
      { enabled: false },
    );
  }
}
