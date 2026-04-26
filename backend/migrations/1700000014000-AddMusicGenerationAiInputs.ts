import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMusicGenerationAiInputs1700000014000
  implements MigrationInterface
{
  name = 'AddMusicGenerationAiInputs1700000014000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      ADD COLUMN "ai_inputs" jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "music_generation_jobs"
      DROP COLUMN "ai_inputs"
    `);
  }
}
