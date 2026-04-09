import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCopyrightPuidSchemaVersion1700000011000 implements MigrationInterface {
  name = 'AddCopyrightPuidSchemaVersion1700000011000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "puidSchemaVersion" character varying
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "puidSchemaVersion"
    `);
  }
}
