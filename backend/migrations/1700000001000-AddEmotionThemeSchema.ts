import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmotionThemeSchema1700000001000 implements MigrationInterface {
  name = 'AddEmotionThemeSchema1700000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "emotion_type_enum" AS ENUM(
          'happy',
          'calm',
          'sad',
          'energetic',
          'romantic',
          'melancholy',
          'hopeful',
          'anxious'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "scene_preset_enum" AS ENUM(
          'coffee_shop',
          'work_focus',
          'sleep',
          'workout',
          'meditation',
          'party',
          'study',
          'relaxation'
        );
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "musics"
      ADD COLUMN IF NOT EXISTS "emotionType" "emotion_type_enum",
      ADD COLUMN IF NOT EXISTS "scenePreset" "scene_preset_enum",
      ADD COLUMN IF NOT EXISTS "style" character varying,
      ADD COLUMN IF NOT EXISTS "themeId" character varying,
      ADD COLUMN IF NOT EXISTS "themeVersion" integer,
      ADD COLUMN IF NOT EXISTS "visualSeed" integer,
      ADD COLUMN IF NOT EXISTS "particleType" character varying,
      ADD COLUMN IF NOT EXISTS "emotionTag" character varying
    `);

    await queryRunner.query(`
      UPDATE "musics"
      SET "emotionType" = CASE
        WHEN "emotionTag" IN ('happy', 'calm', 'sad', 'energetic', 'romantic', 'melancholy', 'hopeful', 'anxious')
          THEN "emotionTag"::"emotion_type_enum"
        WHEN "emotionTag" = '快乐' THEN 'happy'::"emotion_type_enum"
        WHEN "emotionTag" = '平静' THEN 'calm'::"emotion_type_enum"
        WHEN "emotionTag" IN ('伤感', '悲伤') THEN 'sad'::"emotion_type_enum"
        WHEN "emotionTag" = '活力' THEN 'energetic'::"emotion_type_enum"
        WHEN "emotionTag" = '浪漫' THEN 'romantic'::"emotion_type_enum"
        WHEN "emotionTag" IN ('忧郁', '孤独', '思念') THEN 'melancholy'::"emotion_type_enum"
        WHEN "emotionTag" IN ('希望', '治愈') THEN 'hopeful'::"emotion_type_enum"
        WHEN "emotionTag" IN ('焦虑', '失眠') THEN 'anxious'::"emotion_type_enum"
        WHEN "emotionColor" = 'from-yellow-400 via-orange-400 to-pink-400' THEN 'happy'::"emotion_type_enum"
        WHEN "emotionColor" = 'from-blue-600 via-cyan-600 to-teal-600' THEN 'calm'::"emotion_type_enum"
        WHEN "emotionColor" = 'from-gray-600 via-blue-600 to-indigo-600' THEN 'sad'::"emotion_type_enum"
        WHEN "emotionColor" = 'from-red-500 via-orange-500 to-yellow-500' THEN 'energetic'::"emotion_type_enum"
        WHEN "emotionColor" = 'from-pink-500 via-rose-500 to-red-500' THEN 'romantic'::"emotion_type_enum"
        WHEN "emotionColor" IN (
          'from-purple-900 via-pink-900 to-rose-900',
          'from-purple-600 via-fuchsia-600 to-pink-600'
        ) THEN 'melancholy'::"emotion_type_enum"
        WHEN "emotionColor" = 'from-green-500 via-emerald-500 to-teal-500' THEN 'hopeful'::"emotion_type_enum"
        WHEN "emotionColor" IN (
          'from-indigo-900 via-purple-900 to-blue-900',
          'from-orange-600 via-red-600 to-rose-700'
        ) THEN 'anxious'::"emotion_type_enum"
        ELSE NULL
      END
      WHERE "emotionType" IS NULL
    `);

    await queryRunner.query(`
      UPDATE "musics"
      SET
        "emotionTag" = COALESCE("emotionTag", "emotionType"::text),
        "themeId" = COALESCE("themeId", CASE
          WHEN "emotionType" IS NOT NULL THEN 'emotion-' || "emotionType"::text
          ELSE 'default'
        END),
        "themeVersion" = COALESCE("themeVersion", 1),
        "visualSeed" = COALESCE("visualSeed", floor(random() * 2147483647)::integer),
        "particleType" = COALESCE("particleType", 'default')
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_musics_emotionType" ON "musics" ("emotionType")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_musics_scenePreset" ON "musics" ("scenePreset")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_musics_emotionTag" ON "musics" ("emotionTag")
    `);

    await queryRunner.query(`
      ALTER TABLE "musics" DROP COLUMN IF EXISTS "emotionColor"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "musics"
      ADD COLUMN IF NOT EXISTS "emotionColor" character varying
    `);

    await queryRunner.query(`
      UPDATE "musics"
      SET "emotionColor" = CASE "emotionType"
        WHEN 'happy' THEN 'from-yellow-400 via-orange-400 to-pink-400'
        WHEN 'calm' THEN 'from-blue-600 via-cyan-600 to-teal-600'
        WHEN 'sad' THEN 'from-gray-600 via-blue-600 to-indigo-600'
        WHEN 'energetic' THEN 'from-red-500 via-orange-500 to-yellow-500'
        WHEN 'romantic' THEN 'from-pink-500 via-rose-500 to-red-500'
        WHEN 'melancholy' THEN 'from-purple-900 via-pink-900 to-rose-900'
        WHEN 'hopeful' THEN 'from-green-500 via-emerald-500 to-teal-500'
        WHEN 'anxious' THEN 'from-orange-600 via-red-600 to-rose-700'
        ELSE 'from-purple-500 via-pink-500 to-indigo-500'
      END
      WHERE "emotionColor" IS NULL
    `);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_musics_emotionTag"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_musics_scenePreset"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_musics_emotionType"`);

    await queryRunner.query(`
      ALTER TABLE "musics"
      DROP COLUMN IF EXISTS "particleType",
      DROP COLUMN IF EXISTS "visualSeed",
      DROP COLUMN IF EXISTS "themeVersion",
      DROP COLUMN IF EXISTS "themeId",
      DROP COLUMN IF EXISTS "style",
      DROP COLUMN IF EXISTS "scenePreset",
      DROP COLUMN IF EXISTS "emotionType",
      DROP COLUMN IF EXISTS "emotionTag"
    `);

    await queryRunner.query(`DROP TYPE IF EXISTS "scene_preset_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "emotion_type_enum"`);
  }
}
