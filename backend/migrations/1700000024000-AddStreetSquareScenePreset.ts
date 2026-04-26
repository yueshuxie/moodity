import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddStreetSquareScenePreset1700000024000 implements MigrationInterface {
  name = 'AddStreetSquareScenePreset1700000024000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "scene_preset_enum" ADD VALUE IF NOT EXISTS 'street_square'`);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // PostgreSQL enum values cannot be removed safely without rebuilding the type.
  }
}
