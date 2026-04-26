import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExpandEmotionAndSceneEnums1700000015000 implements MigrationInterface {
  name = 'ExpandEmotionAndSceneEnums1700000015000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const emotionValues = [
      'angry',
      'confident',
      'passionate',
      'heartbroken',
      'relieved',
      'nostalgic',
      'sweet',
      'dark',
      'broken',
    ];

    const sceneValues = [
      'self_listening',
      'social_post',
      'send_to_someone',
      'short_video',
      'live_voiceover',
      'cafe_restaurant',
      'store_bgm',
      'fitness_running',
      'bar_dj',
      'brand_event',
      'travel',
    ];

    for (const value of emotionValues) {
      await queryRunner.query(`ALTER TYPE "emotion_type_enum" ADD VALUE IF NOT EXISTS '${value}'`);
    }

    for (const value of sceneValues) {
      await queryRunner.query(`ALTER TYPE "scene_preset_enum" ADD VALUE IF NOT EXISTS '${value}'`);
    }
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // PostgreSQL does not support dropping enum values safely. Keep as no-op.
  }
}
