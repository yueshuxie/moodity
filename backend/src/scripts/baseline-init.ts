import { AppDataSource } from '../config/data-source';

const BASELINE_TIMESTAMP = 1800000000000;
const BASELINE_NAME = 'BaselineCurrentSchema1800000000000';

async function main(): Promise<void> {
  await AppDataSource.initialize();
  const queryRunner = AppDataSource.createQueryRunner();

  try {
    await AppDataSource.synchronize();

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "migrations" (
        "id" SERIAL NOT NULL,
        "timestamp" bigint NOT NULL,
        "name" character varying NOT NULL,
        CONSTRAINT "PK_migrations_id" PRIMARY KEY ("id")
      )
    `);

    const existing = await queryRunner.query(
      'SELECT 1 FROM "migrations" WHERE "timestamp" = $1 AND "name" = $2 LIMIT 1',
      [BASELINE_TIMESTAMP, BASELINE_NAME],
    );

    if (existing.length === 0) {
      await queryRunner.query(
        'INSERT INTO "migrations" ("timestamp", "name") VALUES ($1, $2)',
        [BASELINE_TIMESTAMP, BASELINE_NAME],
      );
    }

    // eslint-disable-next-line no-console
    console.log(`Baseline initialized and marked as applied: ${BASELINE_NAME}`);
  } finally {
    await queryRunner.release();
    await AppDataSource.destroy();
  }
}

void main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Failed to initialize baseline schema:', error);
  process.exit(1);
});
