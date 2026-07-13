import { MigrationInterface, QueryRunner } from 'typeorm';

export class BaselineCurrentSchema1800000000000 implements MigrationInterface {
  name = 'BaselineCurrentSchema1800000000000';

  public async up(_queryRunner: QueryRunner): Promise<void> {
    // Fresh installs should use baseline:init / baseline:init:prod
    // to synchronize the current schema and mark this migration as applied.
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // No-op by design. This migration is only a baseline marker.
  }
}
