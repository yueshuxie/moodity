import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMoodSceneResolutionState1700000006000 implements MigrationInterface {
  name = 'AddMoodSceneResolutionState1700000006000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      ADD COLUMN IF NOT EXISTS "mood_scene_id" uuid NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      ADD COLUMN IF NOT EXISTS "resolved_config" jsonb NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "musics"
      ADD COLUMN IF NOT EXISTS "mood_scene_id" uuid NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "musics"
      ADD COLUMN IF NOT EXISTS "resolved_config" jsonb NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_music_generation_jobs_mood_scene_id"
      ON "music_generation_jobs" ("mood_scene_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_musics_mood_scene_id"
      ON "musics" ("mood_scene_id")
    `);

    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      ADD CONSTRAINT "FK_music_generation_jobs_mood_scene"
      FOREIGN KEY ("mood_scene_id")
      REFERENCES "mood_scenes"("id")
      ON DELETE SET NULL
    `).catch(() => undefined);

    await queryRunner.query(`
      ALTER TABLE "musics"
      ADD CONSTRAINT "FK_musics_mood_scene"
      FOREIGN KEY ("mood_scene_id")
      REFERENCES "mood_scenes"("id")
      ON DELETE SET NULL
    `).catch(() => undefined);

    await queryRunner.query(`
      UPDATE "music_generation_jobs"
      SET "resolved_config" = jsonb_strip_nulls(
        jsonb_build_object(
          'emotionTag', "emotionTag",
          'scenePreset', "scenePreset",
          'style', "advancedConfig"->>'style',
          'instruments', CASE
            WHEN "advancedConfig" ? 'instruments' THEN "advancedConfig"->'instruments'
            ELSE NULL
          END,
          'tempo', "advancedConfig"->>'tempo',
          'duration', CASE
            WHEN "advancedConfig" ? 'duration' THEN "advancedConfig"->'duration'
            ELSE NULL
          END,
          'bpm', CASE
            WHEN "advancedConfig" ? 'bpm' THEN "advancedConfig"->'bpm'
            ELSE NULL
          END,
          'key', "advancedConfig"->>'key',
          'mode', "advancedConfig"->>'mode',
          'energy', CASE
            WHEN "advancedConfig" ? 'energy' THEN "advancedConfig"->'energy'
            ELSE NULL
          END,
          'complexity', CASE
            WHEN "advancedConfig" ? 'complexity' THEN "advancedConfig"->'complexity'
            ELSE NULL
          END,
          'moodWeight', CASE
            WHEN "advancedConfig" ? 'moodWeight' THEN "advancedConfig"->'moodWeight'
            ELSE NULL
          END,
          'lyrics', "advancedConfig"->>'lyrics',
          'weather', "advancedConfig"->>'weather',
          'timeOfDay', "advancedConfig"->>'timeOfDay',
          'activity', "advancedConfig"->>'activity',
          'location', "advancedConfig"->>'location',
          'lyricLanguage', "advancedConfig"->>'lyricLanguage'
        )
      )
      WHERE "resolved_config" IS NULL
    `);

    await queryRunner.query(`
      UPDATE "musics"
      SET "resolved_config" = jsonb_strip_nulls(
        jsonb_build_object(
          'emotionTag', COALESCE("emotionType"::text, "emotionTag"),
          'scenePreset', "scenePreset"::text,
          'style', "style",
          'lyrics', "lyrics"
        )
      )
      WHERE "resolved_config" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "musics"
      DROP CONSTRAINT IF EXISTS "FK_musics_mood_scene"
    `);

    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      DROP CONSTRAINT IF EXISTS "FK_music_generation_jobs_mood_scene"
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_musics_mood_scene_id"
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_music_generation_jobs_mood_scene_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "musics"
      DROP COLUMN IF EXISTS "resolved_config"
    `);

    await queryRunner.query(`
      ALTER TABLE "musics"
      DROP COLUMN IF EXISTS "mood_scene_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      DROP COLUMN IF EXISTS "resolved_config"
    `);

    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      DROP COLUMN IF EXISTS "mood_scene_id"
    `);
  }
}
