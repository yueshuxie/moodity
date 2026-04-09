import { MigrationInterface, QueryRunner } from 'typeorm';

type MoodSceneSeed = {
  code: string;
  displayOrder: number;
  enabled?: boolean;
  emoji?: string;
  names: Record<'zh' | 'en', string>;
  descriptions: Record<'zh' | 'en', string>;
  defaults: Record<string, unknown>;
  musicParams?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
};

const MOOD_SCENE_SEEDS: MoodSceneSeed[] = [
  {
    code: 'midnight-insomnia',
    displayOrder: 1,
    emoji: '🌙',
    names: { zh: '深夜失眠', en: 'Midnight Insomnia' },
    descriptions: {
      zh: '寂静深夜，思绪很多，适合安静又略带忧郁的氛围。',
      en: 'A quiet late-night preset for restless thoughts and gentle melancholy.',
    },
    defaults: {
      emotionType: 'melancholy',
      scenePreset: 'sleep',
      style: 'ambient',
      instruments: ['piano', 'strings'],
      tempo: 'slow',
      duration: 30,
      weather: 'rainy',
      timeOfDay: 'late_night',
      activity: 'trying_to_sleep',
      location: 'bedroom',
      lyricLanguage: 'zh',
    },
    musicParams: {
      bpm: 72,
      key: 'D',
      mode: 'minor',
      moodWeight: 0.92,
      complexity: 2,
      energy: 0.24,
    },
  },
  {
    code: 'rainy-commute',
    displayOrder: 2,
    emoji: '🌧️',
    names: { zh: '雨天通勤', en: 'Rainy Commute' },
    descriptions: {
      zh: '下班回家路上的城市感情绪音乐，带一点潮湿和孤独。',
      en: 'A moody city preset for a rainy ride home after work.',
    },
    defaults: {
      emotionType: 'sad',
      scenePreset: 'relaxation',
      style: 'cinematic',
      instruments: ['piano', 'synth'],
      tempo: 'slow',
      duration: 30,
      weather: 'rainy',
      timeOfDay: 'evening',
      activity: 'commuting_home',
      location: 'subway',
      lyricLanguage: 'zh',
    },
    musicParams: {
      bpm: 78,
      key: 'F',
      mode: 'minor',
      moodWeight: 0.88,
      complexity: 3,
      energy: 0.32,
    },
  },
  {
    code: 'sunrise-reset',
    displayOrder: 3,
    emoji: '🌅',
    names: { zh: '晨光重启', en: 'Sunrise Reset' },
    descriptions: {
      zh: '适合新一天开始时的治愈和希望感，轻盈不吵闹。',
      en: 'A gentle, hopeful morning preset for a clean emotional reset.',
    },
    defaults: {
      emotionType: 'hopeful',
      scenePreset: 'meditation',
      style: 'ambient',
      instruments: ['piano', 'flute'],
      tempo: 'medium',
      duration: 30,
      weather: 'sunny',
      timeOfDay: 'morning',
      activity: 'waking_up',
      location: 'home',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 96,
      key: 'G',
      mode: 'major',
      moodWeight: 0.8,
      complexity: 2,
      energy: 0.48,
    },
  },
  {
    code: 'cafe-focus-flow',
    displayOrder: 4,
    emoji: '☕',
    names: { zh: '咖啡专注流', en: 'Cafe Focus Flow' },
    descriptions: {
      zh: '适合工作或学习时保持稳定节奏和舒适注意力。',
      en: 'A steady and warm preset for work, study, and gentle focus.',
    },
    defaults: {
      emotionType: 'calm',
      scenePreset: 'work_focus',
      style: 'lofi',
      instruments: ['piano', 'drums'],
      tempo: 'medium',
      duration: 30,
      weather: 'cloudy',
      timeOfDay: 'afternoon',
      activity: 'working',
      location: 'coffee_shop',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 102,
      key: 'C',
      mode: 'major',
      moodWeight: 0.68,
      complexity: 2,
      energy: 0.46,
    },
  },
  {
    code: 'weekend-party-spark',
    displayOrder: 5,
    emoji: '🎉',
    names: { zh: '周末微醺派对', en: 'Weekend Party Spark' },
    descriptions: {
      zh: '适合和朋友一起放松、微醺、逐渐升温的热闹氛围。',
      en: 'A bright and energetic preset for light party vibes with friends.',
    },
    defaults: {
      emotionType: 'energetic',
      scenePreset: 'party',
      style: 'electronic',
      instruments: ['synth', 'drums'],
      tempo: 'fast',
      duration: 30,
      weather: 'sunny',
      timeOfDay: 'evening',
      activity: 'hanging_out',
      location: 'rooftop',
      lyricLanguage: 'en',
    },
    musicParams: {
      bpm: 128,
      key: 'A',
      mode: 'major',
      moodWeight: 0.84,
      complexity: 3,
      energy: 0.86,
    },
  },
];

export class AddMoodScenesCatalog1700000005000 implements MigrationInterface {
  name = 'AddMoodScenesCatalog1700000005000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "mood_scenes" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "code" character varying(64) NOT NULL,
        "enabled" boolean NOT NULL DEFAULT true,
        "display_order" integer NOT NULL DEFAULT 0,
        "emoji" character varying(16),
        "defaults" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "music_params" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "PK_mood_scenes_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_mood_scenes_code" UNIQUE ("code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "mood_scene_locales" (
        "mood_scene_id" uuid NOT NULL,
        "locale" character varying(10) NOT NULL,
        "name" character varying(100) NOT NULL,
        "description" text,
        CONSTRAINT "PK_mood_scene_locales" PRIMARY KEY ("mood_scene_id", "locale"),
        CONSTRAINT "FK_mood_scene_locales_scene"
          FOREIGN KEY ("mood_scene_id")
          REFERENCES "mood_scenes"("id")
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_mood_scenes_enabled_order"
      ON "mood_scenes" ("enabled", "display_order")
    `);

    await queryRunner.query(`
      INSERT INTO "config_manifests" ("scope", "version", "minAppVersion")
      VALUES ('mood_scenes', '1.0.0', '1.0.0')
      ON CONFLICT ("scope")
      DO UPDATE SET
        "version" = EXCLUDED."version",
        "minAppVersion" = EXCLUDED."minAppVersion",
        "updated_at" = now()
    `);

    for (const seed of MOOD_SCENE_SEEDS) {
      const rows = await queryRunner.query(
        `
          INSERT INTO "mood_scenes" (
            "code",
            "enabled",
            "display_order",
            "emoji",
            "defaults",
            "music_params",
            "metadata"
          )
          VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb)
          ON CONFLICT ("code")
          DO UPDATE SET
            "enabled" = EXCLUDED."enabled",
            "display_order" = EXCLUDED."display_order",
            "emoji" = EXCLUDED."emoji",
            "defaults" = EXCLUDED."defaults",
            "music_params" = EXCLUDED."music_params",
            "metadata" = EXCLUDED."metadata",
            "updated_at" = now()
          RETURNING "id"
        `,
        [
          seed.code,
          seed.enabled ?? true,
          seed.displayOrder,
          seed.emoji ?? null,
          JSON.stringify(seed.defaults),
          JSON.stringify(seed.musicParams ?? {}),
          JSON.stringify(seed.metadata ?? {}),
        ],
      );

      const moodSceneId = rows[0]?.id;

      for (const locale of ['zh', 'en'] as const) {
        await queryRunner.query(
          `
            INSERT INTO "mood_scene_locales" (
              "mood_scene_id",
              "locale",
              "name",
              "description"
            )
            VALUES ($1, $2, $3, $4)
            ON CONFLICT ("mood_scene_id", "locale")
            DO UPDATE SET
              "name" = EXCLUDED."name",
              "description" = EXCLUDED."description"
          `,
          [moodSceneId, locale, seed.names[locale], seed.descriptions[locale]],
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_mood_scenes_enabled_order"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "mood_scene_locales"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "mood_scenes"`);
    await queryRunner.query(`
      DELETE FROM "config_manifests"
      WHERE "scope" = 'mood_scenes'
    `);
  }
}
