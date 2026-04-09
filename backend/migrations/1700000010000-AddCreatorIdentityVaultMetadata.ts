import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCreatorIdentityVaultMetadata1700000010000 implements MigrationInterface {
  name = 'AddCreatorIdentityVaultMetadata1700000010000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "creator_identity_vault"
      ADD COLUMN IF NOT EXISTS "schemaVersion" character varying
    `);

    await queryRunner.query(`
      ALTER TABLE "creator_identity_vault"
      ADD COLUMN IF NOT EXISTS "payloadChecksum" character varying
    `);

    await queryRunner.query(`
      ALTER TABLE "creator_identity_vault"
      ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
    `);

    await queryRunner.query(`
      UPDATE "creator_identity_vault"
      SET "updatedAt" = COALESCE("updatedAt", "createdAt", now())
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "creator_identity_vault"
      DROP COLUMN IF EXISTS "updatedAt"
    `);

    await queryRunner.query(`
      ALTER TABLE "creator_identity_vault"
      DROP COLUMN IF EXISTS "payloadChecksum"
    `);

    await queryRunner.query(`
      ALTER TABLE "creator_identity_vault"
      DROP COLUMN IF EXISTS "schemaVersion"
    `);
  }
}
