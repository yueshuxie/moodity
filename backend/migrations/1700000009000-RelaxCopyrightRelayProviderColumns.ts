import { MigrationInterface, QueryRunner } from 'typeorm';

export class RelaxCopyrightRelayProviderColumns1700000009000 implements MigrationInterface {
  name = 'RelaxCopyrightRelayProviderColumns1700000009000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ALTER COLUMN "relayProvider" TYPE character varying
      USING "relayProvider"::text
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ALTER COLUMN "publishRelayProvider" TYPE character varying
      USING "publishRelayProvider"::text
    `).catch(() => undefined);

    await queryRunner.query(`
      DROP TYPE IF EXISTS "public"."copyright_claim_jobs_relayprovider_enum"
    `).catch(() => undefined);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "public"."copyright_claim_jobs_relayprovider_enum"
      AS ENUM('local', 'otsless')
    `).catch(() => undefined);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ALTER COLUMN "relayProvider" TYPE "public"."copyright_claim_jobs_relayprovider_enum"
      USING "relayProvider"::text::"public"."copyright_claim_jobs_relayprovider_enum"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ALTER COLUMN "publishRelayProvider" TYPE "public"."copyright_claim_jobs_relayprovider_enum"
      USING "publishRelayProvider"::text::"public"."copyright_claim_jobs_relayprovider_enum"
    `).catch(() => undefined);
  }
}
