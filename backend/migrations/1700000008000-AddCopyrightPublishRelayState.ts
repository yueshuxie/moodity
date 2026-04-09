import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCopyrightPublishRelayState1700000008000 implements MigrationInterface {
  name = 'AddCopyrightPublishRelayState1700000008000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "publishRelayProvider" "public"."copyright_claim_jobs_relayprovider_enum" NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "publishRelayJobId" character varying NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "publishRelayStatus" character varying NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "publishRelayErrorCode" character varying NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "publishRelayErrorMessage" character varying NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "publishRelayLastSyncedAt" timestamp NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "publishTxHash" character varying NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "publishedAt" timestamp NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_copyright_claim_jobs_publishRelayJobId"
      ON "copyright_claim_jobs" ("publishRelayJobId")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_copyright_claim_jobs_publishRelayJobId"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "publishedAt"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "publishTxHash"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "publishRelayLastSyncedAt"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "publishRelayErrorMessage"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "publishRelayErrorCode"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "publishRelayStatus"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "publishRelayJobId"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "publishRelayProvider"
    `);
  }
}
