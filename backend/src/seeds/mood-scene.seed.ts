import { DataSource } from 'typeorm';
import {
  DEFAULT_MOOD_SCENE_MANIFEST,
  DEFAULT_MOOD_SCENE_SEEDS,
  MOOD_SCENE_MANIFEST_SCOPE,
} from '../common/constants/mood-scene.constants';
import { SupportedLocale } from '../common/constants/locale.constants';
import { ConfigManifest } from '../modules/music/entities/config-manifest.entity';
import { MoodScene } from '../modules/music/entities/mood-scene.entity';
import { MoodSceneLocale } from '../modules/music/entities/mood-scene-locale.entity';

export async function seedMoodScenes(dataSource: DataSource): Promise<void> {
  const manifestRepository = dataSource.getRepository(ConfigManifest);
  const moodSceneRepository = dataSource.getRepository(MoodScene);
  const localeRepository = dataSource.getRepository(MoodSceneLocale);

  await manifestRepository.save(
    manifestRepository.create({
      scope: MOOD_SCENE_MANIFEST_SCOPE,
      version: DEFAULT_MOOD_SCENE_MANIFEST.version,
      minAppVersion: DEFAULT_MOOD_SCENE_MANIFEST.minAppVersion,
    }),
  );

  for (const seed of DEFAULT_MOOD_SCENE_SEEDS) {
    let moodScene = await moodSceneRepository.findOne({
      where: { code: seed.code },
    });

    if (!moodScene) {
      moodScene = moodSceneRepository.create({ code: seed.code });
    }

    moodScene.enabled = seed.enabled ?? true;
    moodScene.displayOrder = seed.displayOrder;
    moodScene.emoji = seed.emoji || null;
    moodScene.defaults = seed.defaults;
    moodScene.musicParams = seed.musicParams || {};
    moodScene.metadata = seed.metadata || {};

    moodScene = await moodSceneRepository.save(moodScene);

    for (const [locale, name] of Object.entries(seed.names) as [SupportedLocale, string][]) {
      let localeRecord = await localeRepository.findOne({
        where: {
          moodSceneId: moodScene.id,
          locale,
        },
      });

      if (!localeRecord) {
        localeRecord = localeRepository.create({
          moodSceneId: moodScene.id,
          locale,
        });
      }

      localeRecord.name = name;
      localeRecord.description = seed.descriptions[locale] || null;

      await localeRepository.save(localeRecord);
    }
  }
}
