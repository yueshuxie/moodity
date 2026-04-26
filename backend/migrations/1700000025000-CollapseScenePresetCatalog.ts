import { MigrationInterface, QueryRunner } from 'typeorm';

export class CollapseScenePresetCatalog1700000025000 implements MigrationInterface {
  name = 'CollapseScenePresetCatalog1700000025000';

  private readonly oldSceneValues = [
    'coffee_shop',
    'work_focus',
    'sleep',
    'workout',
    'meditation',
    'party',
    'study',
    'relaxation',
    'travel',
  ];

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.prepareScenePresetColumn(queryRunner);
    await this.mapStoredScenePresets(queryRunner);
    await this.disableOldCatalogOptions(queryRunner);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Keep as no-op. Scene presets are now configuration-driven strings, not DB enum values.
  }

  private async prepareScenePresetColumn(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "musics"
      ALTER COLUMN "scenePreset" TYPE varchar(64) USING "scenePreset"::text
    `);
  }

  private async mapStoredScenePresets(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "musics"
      SET "scenePreset" = CASE "scenePreset"
        WHEN 'coffee_shop' THEN 'cafe_restaurant'
        WHEN 'work_focus' THEN 'self_listening'
        WHEN 'sleep' THEN 'self_listening'
        WHEN 'workout' THEN 'fitness_running'
        WHEN 'meditation' THEN 'self_listening'
        WHEN 'party' THEN 'bar_dj'
        WHEN 'study' THEN 'self_listening'
        WHEN 'relaxation' THEN 'self_listening'
        WHEN 'travel' THEN 'short_video'
        ELSE "scenePreset"
      END
      WHERE "scenePreset" IN (${this.sqlList(this.oldSceneValues)})
    `);

    await queryRunner.query(this.buildTextSceneMappingSql('"music_generation_jobs"', '"scenePreset"'));
    await queryRunner.query(this.buildJsonbSceneMappingSql('"musics"', '"resolved_config"'));
    await queryRunner.query(this.buildJsonbSceneMappingSql('"music_generation_jobs"', '"advancedConfig"'));
    await queryRunner.query(this.buildJsonbSceneMappingSql('"music_generation_jobs"', '"resolved_config"'));
    await queryRunner.query(this.buildJsonbSceneMappingSql('"mood_scenes"', '"defaults"'));
  }

  private async disableOldCatalogOptions(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "preset_options"
      SET "enabled" = false
      WHERE "category" = 'scene'
        AND "code" IN (${this.sqlList(this.oldSceneValues)})
    `);

    await queryRunner.query(`
      UPDATE "mood_scenes"
      SET "enabled" = false
      WHERE "code" IN (
        'midnight-insomnia',
        'rainy-melancholy',
        'morning-energy',
        'commute-calm',
        'work-focus',
        'weekend-party',
        'cafe-relax',
        'missing-someone',
        'healing-moment',
        'workout-energy'
      )
    `);
  }

  private buildTextSceneMappingSql(tableName: string, columnName: string): string {
    return `
      UPDATE ${tableName}
      SET ${columnName} = CASE ${columnName}
        WHEN 'coffee_shop' THEN 'cafe_restaurant'
        WHEN 'work_focus' THEN 'self_listening'
        WHEN 'sleep' THEN 'self_listening'
        WHEN 'workout' THEN 'fitness_running'
        WHEN 'meditation' THEN 'self_listening'
        WHEN 'party' THEN 'bar_dj'
        WHEN 'study' THEN 'self_listening'
        WHEN 'relaxation' THEN 'self_listening'
        WHEN 'travel' THEN 'short_video'
        ELSE ${columnName}
      END
      WHERE ${columnName} IN (${this.sqlList(this.oldSceneValues)})
    `;
  }

  private buildJsonbSceneMappingSql(tableName: string, columnName: string): string {
    return `
      UPDATE ${tableName}
      SET ${columnName} = jsonb_set(
        ${columnName},
        '{scenePreset}',
        to_jsonb((
          CASE ${columnName}->>'scenePreset'
            WHEN 'coffee_shop' THEN 'cafe_restaurant'
            WHEN 'work_focus' THEN 'self_listening'
            WHEN 'sleep' THEN 'self_listening'
            WHEN 'workout' THEN 'fitness_running'
            WHEN 'meditation' THEN 'self_listening'
            WHEN 'party' THEN 'bar_dj'
            WHEN 'study' THEN 'self_listening'
            WHEN 'relaxation' THEN 'self_listening'
            WHEN 'travel' THEN 'short_video'
            ELSE ${columnName}->>'scenePreset'
          END
        )::text),
        false
      )
      WHERE ${columnName} IS NOT NULL
        AND ${columnName}->>'scenePreset' IN (${this.sqlList(this.oldSceneValues)})
    `;
  }

  private sqlList(values: string[]): string {
    return values.map((value) => `'${value}'`).join(', ');
  }
}
