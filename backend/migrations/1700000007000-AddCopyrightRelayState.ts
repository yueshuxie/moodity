import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCopyrightRelayState1700000007000 implements MigrationInterface {
  name = 'AddCopyrightRelayState1700000007000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "public"."copyright_claim_jobs_relayprovider_enum"
      AS ENUM('local', 'otsless')
    `).catch(() => undefined);

    await queryRunner.query(`
      CREATE TYPE "public"."copyright_claim_jobs_relaymethod_enum"
      AS ENUM('claim', 'publish')
    `).catch(() => undefined);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "relayProvider" "public"."copyright_claim_jobs_relayprovider_enum" NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "relayMethod" "public"."copyright_claim_jobs_relaymethod_enum" NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "relayJobId" character varying NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "relayStatus" character varying NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "relayErrorCode" character varying NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "relayErrorMessage" character varying NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN IF NOT EXISTS "relayLastSyncedAt" timestamp NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_copyright_claim_jobs_relayJobId"
      ON "copyright_claim_jobs" ("relayJobId")
    `);

    await queryRunner.query(`
      UPDATE "copyright_claim_jobs"
      SET
        "relayProvider" = COALESCE("relayProvider", 'local'),
        "relayMethod" = COALESCE("relayMethod", 'claim'),
        "relayStatus" = COALESCE("relayStatus", CASE
          WHEN "status" = 'failed' THEN 'failed'
          WHEN "claimTxHash" IS NOT NULL THEN 'broadcasted'
          ELSE 'processing'
        END)
      WHERE "relayProvider" IS NULL
         OR "relayMethod" IS NULL
         OR "relayStatus" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_copyright_claim_jobs_relayJobId"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "relayLastSyncedAt"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "relayErrorMessage"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "relayErrorCode"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "relayStatus"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "relayJobId"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "relayMethod"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN IF EXISTS "relayProvider"
    `);

    await queryRunner.query(`
      DROP TYPE IF EXISTS "public"."copyright_claim_jobs_relaymethod_enum"
    `);

    await queryRunner.query(`
      DROP TYPE IF EXISTS "public"."copyright_claim_jobs_relayprovider_enum"
    `);
  }
}
