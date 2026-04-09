import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixReferralCodeUsedByType1700000003000 implements MigrationInterface {
  name = 'FixReferralCodeUsedByType1700000003000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "referral_codes"
      ALTER COLUMN "usedBy" TYPE text[]
      USING COALESCE(
        ARRAY(
          SELECT item::text
          FROM unnest(COALESCE("usedBy", '{}'::integer[])) AS item
        ),
        '{}'::text[]
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "referral_codes"
      ALTER COLUMN "usedBy" SET DEFAULT '{}'::text[]
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "referral_codes"
      ALTER COLUMN "usedBy" TYPE integer[]
      USING COALESCE(
        ARRAY(
          SELECT item::integer
          FROM unnest(COALESCE("usedBy", '{}'::text[])) AS item
        ),
        '{}'::integer[]
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "referral_codes"
      ALTER COLUMN "usedBy" SET DEFAULT '{}'::integer[]
    `);
  }
}
