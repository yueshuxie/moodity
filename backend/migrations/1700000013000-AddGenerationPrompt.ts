import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGenerationPrompt1700000013000 implements MigrationInterface {
  name = 'AddGenerationPrompt1700000013000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "musics"
      ADD COLUMN IF NOT EXISTS "generation_prompt" text
    `);

    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      ADD COLUMN IF NOT EXISTS "generation_prompt" text
    `);

    await queryRunner.query(`
      UPDATE "music_generation_jobs"
      SET "generation_prompt" = "prompt"
      WHERE "generation_prompt" IS NULL
        AND "prompt" IS NOT NULL
    `);

    await queryRunner.query(`
      UPDATE "musics" AS m
      SET "generation_prompt" = COALESCE(
        m."generation_prompt",
        j."generation_prompt",
        j."prompt"
      )
      FROM "music_generation_jobs" AS j
      WHERE CAST(m."generationJobId" AS text) = CAST(j."id" AS text)
        AND (
          m."generation_prompt" IS NULL
          OR m."generation_prompt" = ''
        )
        AND (
          j."generation_prompt" IS NOT NULL
          OR j."prompt" IS NOT NULL
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      DROP COLUMN IF EXISTS "generation_prompt"
    `);

    await queryRunner.query(`
      ALTER TABLE "musics"
      DROP COLUMN IF EXISTS "generation_prompt"
    `);
  }
}
