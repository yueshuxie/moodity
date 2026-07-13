import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMusicLyrics1700000002000 implements MigrationInterface {
  name = 'AddMusicLyrics1700000002000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "musics"
      ADD COLUMN IF NOT EXISTS "lyrics" text
    `);

    await queryRunner.query(`
      UPDATE "musics" AS m
      SET "lyrics" = COALESCE(
        m."lyrics",
        j."advancedConfig"->>'lyrics',
        j."providerResponse"->'input'->>'lyrics'
      )
      FROM "music_generation_jobs" AS j
      WHERE j."id"::text = m."generationJobId"
        AND m."lyrics" IS NULL
        AND COALESCE(
          j."advancedConfig"->>'lyrics',
          j."providerResponse"->'input'->>'lyrics'
        ) IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "musics"
      DROP COLUMN IF EXISTS "lyrics"
    `);
  }
}
