import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPerWorkSigningAddresses1700000012000 implements MigrationInterface {
  name = 'AddPerWorkSigningAddresses1700000012000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      ADD COLUMN "claimantAddress" character varying,
      ADD COLUMN "publishAddress" character varying
    `);

    await queryRunner.query(`
      ALTER TABLE "musics"
      ADD COLUMN "claimantAddress" character varying,
      ADD COLUMN "publishAddress" character varying
    `);

    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN "lastSigningWalletAddress" character varying,
      ADD COLUMN "lastSigningMethod" character varying,
      ADD COLUMN "lastSigningProviderName" character varying,
      ADD COLUMN "lastSignedAt" TIMESTAMP
    `);

    await queryRunner.query(`
      UPDATE "copyright_claim_jobs"
      SET "claimantAddress" = LOWER("walletAddress")
      WHERE "walletAddress" IS NOT NULL AND "claimantAddress" IS NULL
    `);

    await queryRunner.query(`
      UPDATE "musics" AS m
      SET "claimantAddress" = LOWER(j."walletAddress")
      FROM "copyright_claim_jobs" AS j
      WHERE j."musicId" = m."id"
        AND j."walletAddress" IS NOT NULL
        AND m."claimantAddress" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN "lastSignedAt",
      DROP COLUMN "lastSigningProviderName",
      DROP COLUMN "lastSigningMethod",
      DROP COLUMN "lastSigningWalletAddress"
    `);

    await queryRunner.query(`
      ALTER TABLE "musics"
      DROP COLUMN "publishAddress",
      DROP COLUMN "claimantAddress"
    `);

    await queryRunner.query(`
      ALTER TABLE "copyright_claim_jobs"
      DROP COLUMN "publishAddress",
      DROP COLUMN "claimantAddress"
    `);
  }
}
