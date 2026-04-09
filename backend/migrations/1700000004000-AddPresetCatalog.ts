import { MigrationInterface, QueryRunner } from 'typeorm';

type PresetSeed = {
  category: string;
  code: string;
  labels: Record<'zh' | 'en', string>;
  displayOrder: number;
  enabled?: boolean;
  icon?: string;
  themeId?: string;
  themeVersion?: number;
  primaryColor?: string;
  secondaryColor?: string;
  gradientDirection?: string;
  particleType?: string;
  metadata?: Record<string, unknown>;
};

const PRESET_SEEDS: PresetSeed[] = [
  {
    category: 'emotion',
    code: 'happy',
    labels: { zh: '快乐', en: 'Happy' },
    displayOrder: 1,
    themeId: 'emotion-happy',
    themeVersion: 1,
    primaryColor: '#FBBF24',
    secondaryColor: '#F97316',
    gradientDirection: '135deg',
    particleType: 'default',
  },
  {
    category: 'emotion',
    code: 'calm',
    labels: { zh: '平静', en: 'Calm' },
    displayOrder: 2,
    themeId: 'emotion-calm',
    themeVersion: 1,
    primaryColor: '#2563EB',
    secondaryColor: '#0891B2',
    gradientDirection: '135deg',
    particleType: 'default',
  },
  {
    category: 'emotion',
    code: 'sad',
    labels: { zh: '伤感', en: 'Sad' },
    displayOrder: 3,
    themeId: 'emotion-sad',
    themeVersion: 1,
    primaryColor: '#6B7280',
    secondaryColor: '#374151',
    gradientDirection: '180deg',
    particleType: 'default',
  },
  {
    category: 'emotion',
    code: 'energetic',
    labels: { zh: '活力', en: 'Energetic' },
    displayOrder: 4,
    themeId: 'emotion-energetic',
    themeVersion: 1,
    primaryColor: '#EF4444',
    secondaryColor: '#F97316',
    gradientDirection: '45deg',
    particleType: 'default',
  },
  {
    category: 'emotion',
    code: 'romantic',
    labels: { zh: '浪漫', en: 'Romantic' },
    displayOrder: 5,
    themeId: 'emotion-romantic',
    themeVersion: 1,
    primaryColor: '#EC4899',
    secondaryColor: '#F43F5E',
    gradientDirection: '135deg',
    particleType: 'default',
  },
  {
    category: 'emotion',
    code: 'melancholy',
    labels: { zh: '忧郁', en: 'Melancholy' },
    displayOrder: 6,
    themeId: 'emotion-melancholy',
    themeVersion: 1,
    primaryColor: '#7C3AED',
    secondaryColor: '#6D28D9',
    gradientDirection: '180deg',
    particleType: 'default',
  },
  {
    category: 'emotion',
    code: 'hopeful',
    labels: { zh: '希望', en: 'Hopeful' },
    displayOrder: 7,
    themeId: 'emotion-hopeful',
    themeVersion: 1,
    primaryColor: '#10B981',
    secondaryColor: '#059669',
    gradientDirection: '135deg',
    particleType: 'default',
  },
  {
    category: 'emotion',
    code: 'anxious',
    labels: { zh: '焦虑', en: 'Anxious' },
    displayOrder: 8,
    themeId: 'emotion-anxious',
    themeVersion: 1,
    primaryColor: '#EA580C',
    secondaryColor: '#DC2626',
    gradientDirection: '90deg',
    particleType: 'default',
  },
  {
    category: 'scene',
    code: 'coffee_shop',
    labels: { zh: '咖啡厅', en: 'Coffee Shop' },
    displayOrder: 1,
    icon: '☕',
  },
  {
    category: 'scene',
    code: 'work_focus',
    labels: { zh: '工作专注', en: 'Work Focus' },
    displayOrder: 2,
    icon: '💼',
  },
  {
    category: 'scene',
    code: 'sleep',
    labels: { zh: '助眠', en: 'Sleep' },
    displayOrder: 3,
    icon: '😴',
  },
  {
    category: 'scene',
    code: 'workout',
    labels: { zh: '运动', en: 'Workout' },
    displayOrder: 4,
    icon: '💪',
  },
  {
    category: 'scene',
    code: 'meditation',
    labels: { zh: '冥想', en: 'Meditation' },
    displayOrder: 5,
    icon: '🧘',
  },
  {
    category: 'scene',
    code: 'party',
    labels: { zh: '派对', en: 'Party' },
    displayOrder: 6,
    icon: '🎉',
  },
  {
    category: 'scene',
    code: 'study',
    labels: { zh: '学习', en: 'Study' },
    displayOrder: 7,
    icon: '📚',
  },
  {
    category: 'scene',
    code: 'relaxation',
    labels: { zh: '放松', en: 'Relaxation' },
    displayOrder: 8,
    icon: '🌿',
  },
  {
    category: 'style',
    code: 'ambient',
    labels: { zh: '氛围', en: 'Ambient' },
    displayOrder: 1,
    metadata: { family: 'mood' },
  },
  {
    category: 'style',
    code: 'pop',
    labels: { zh: '流行', en: 'Pop' },
    displayOrder: 2,
    metadata: { family: 'song' },
  },
  {
    category: 'style',
    code: 'cinematic',
    labels: { zh: '电影感', en: 'Cinematic' },
    displayOrder: 3,
    metadata: { family: 'score' },
  },
  {
    category: 'style',
    code: 'lofi',
    labels: { zh: 'Lo-fi', en: 'Lo-fi' },
    displayOrder: 4,
    metadata: { family: 'study' },
  },
  {
    category: 'style',
    code: 'electronic',
    labels: { zh: '电子', en: 'Electronic' },
    displayOrder: 5,
    metadata: { family: 'beat' },
  },
  {
    category: 'instrument',
    code: 'piano',
    labels: { zh: '钢琴', en: 'Piano' },
    displayOrder: 1,
    metadata: { family: 'keyboard' },
  },
  {
    category: 'instrument',
    code: 'guitar',
    labels: { zh: '吉他', en: 'Guitar' },
    displayOrder: 2,
    metadata: { family: 'string' },
  },
  {
    category: 'instrument',
    code: 'strings',
    labels: { zh: '弦乐', en: 'Strings' },
    displayOrder: 3,
    metadata: { family: 'orchestral' },
  },
  {
    category: 'instrument',
    code: 'synth',
    labels: { zh: '合成器', en: 'Synth' },
    displayOrder: 4,
    metadata: { family: 'electronic' },
  },
  {
    category: 'instrument',
    code: 'drums',
    labels: { zh: '鼓组', en: 'Drums' },
    displayOrder: 5,
    metadata: { family: 'rhythm' },
  },
  {
    category: 'instrument',
    code: 'flute',
    labels: { zh: '长笛', en: 'Flute' },
    displayOrder: 6,
    metadata: { family: 'woodwind' },
  },
  {
    category: 'tempo',
    code: 'slow',
    labels: { zh: '慢板', en: 'Slow' },
    displayOrder: 1,
    metadata: { minBpm: 50, maxBpm: 80 },
  },
  {
    category: 'tempo',
    code: 'medium',
    labels: { zh: '中速', en: 'Medium' },
    displayOrder: 2,
    metadata: { minBpm: 81, maxBpm: 115 },
  },
  {
    category: 'tempo',
    code: 'fast',
    labels: { zh: '快速', en: 'Fast' },
    displayOrder: 3,
    metadata: { minBpm: 116, maxBpm: 160 },
  },
  {
    category: 'weather',
    code: 'sunny',
    labels: { zh: '晴天', en: 'Sunny' },
    displayOrder: 1,
  },
  {
    category: 'weather',
    code: 'rainy',
    labels: { zh: '雨天', en: 'Rainy' },
    displayOrder: 2,
  },
  {
    category: 'weather',
    code: 'cloudy',
    labels: { zh: '阴天', en: 'Cloudy' },
    displayOrder: 3,
  },
  {
    category: 'weather',
    code: 'snowy',
    labels: { zh: '雪天', en: 'Snowy' },
    displayOrder: 4,
  },
  {
    category: 'time_of_day',
    code: 'morning',
    labels: { zh: '早晨', en: 'Morning' },
    displayOrder: 1,
  },
  {
    category: 'time_of_day',
    code: 'afternoon',
    labels: { zh: '午后', en: 'Afternoon' },
    displayOrder: 2,
  },
  {
    category: 'time_of_day',
    code: 'evening',
    labels: { zh: '傍晚', en: 'Evening' },
    displayOrder: 3,
  },
  {
    category: 'time_of_day',
    code: 'late_night',
    labels: { zh: '深夜', en: 'Late Night' },
    displayOrder: 4,
  },
];

export class AddPresetCatalog1700000004000 implements MigrationInterface {
  name = 'AddPresetCatalog1700000004000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "config_manifests" (
        "scope" character varying(50) PRIMARY KEY,
        "version" character varying(50) NOT NULL,
        "min_app_version" character varying(20) NOT NULL DEFAULT '1.0.0',
        "updated_at" timestamp NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "preset_options" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "category" character varying(30) NOT NULL,
        "code" character varying(64) NOT NULL,
        "enabled" boolean NOT NULL DEFAULT true,
        "display_order" integer NOT NULL DEFAULT 0,
        "icon" character varying(32),
        "theme_id" character varying(64),
        "theme_version" integer,
        "primary_color" character varying(16),
        "secondary_color" character varying(16),
        "gradient_direction" character varying(16),
        "particle_type" character varying(32),
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "PK_preset_options_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_preset_options_category_code" UNIQUE ("category", "code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "preset_option_locales" (
        "preset_option_id" uuid NOT NULL,
        "locale" character varying(10) NOT NULL,
        "label" character varying(100) NOT NULL,
        "short_label" character varying(50),
        "description" text,
        CONSTRAINT "PK_preset_option_locales" PRIMARY KEY ("preset_option_id", "locale"),
        CONSTRAINT "FK_preset_option_locales_option"
          FOREIGN KEY ("preset_option_id")
          REFERENCES "preset_options"("id")
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_preset_options_category_enabled_order"
      ON "preset_options" ("category", "enabled", "display_order")
    `);

    await queryRunner.query(`
      INSERT INTO "config_manifests" ("scope", "version", "min_app_version")
      VALUES ('presets', '1.0.0', '1.0.0')
      ON CONFLICT ("scope")
      DO UPDATE SET
        "version" = EXCLUDED."version",
        "min_app_version" = EXCLUDED."min_app_version",
        "updated_at" = now()
    `);

    for (const seed of PRESET_SEEDS) {
      const rows = await queryRunner.query(
        `
          INSERT INTO "preset_options" (
            "category",
            "code",
            "enabled",
            "display_order",
            "icon",
            "theme_id",
            "theme_version",
            "primary_color",
            "secondary_color",
            "gradient_direction",
            "particle_type",
            "metadata"
          )
          VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb
          )
          ON CONFLICT ("category", "code")
          DO UPDATE SET
            "enabled" = EXCLUDED."enabled",
            "display_order" = EXCLUDED."display_order",
            "icon" = EXCLUDED."icon",
            "theme_id" = EXCLUDED."theme_id",
            "theme_version" = EXCLUDED."theme_version",
            "primary_color" = EXCLUDED."primary_color",
            "secondary_color" = EXCLUDED."secondary_color",
            "gradient_direction" = EXCLUDED."gradient_direction",
            "particle_type" = EXCLUDED."particle_type",
            "metadata" = EXCLUDED."metadata",
            "updated_at" = now()
          RETURNING "id"
        `,
        [
          seed.category,
          seed.code,
          seed.enabled ?? true,
          seed.displayOrder,
          seed.icon ?? null,
          seed.themeId ?? null,
          seed.themeVersion ?? null,
          seed.primaryColor ?? null,
          seed.secondaryColor ?? null,
          seed.gradientDirection ?? null,
          seed.particleType ?? null,
          JSON.stringify(seed.metadata ?? {}),
        ],
      );

      const presetOptionId = rows[0]?.id;

      for (const [locale, label] of Object.entries(seed.labels)) {
        await queryRunner.query(
          `
            INSERT INTO "preset_option_locales" (
              "preset_option_id",
              "locale",
              "label",
              "short_label",
              "description"
            )
            VALUES ($1, $2, $3, NULL, NULL)
            ON CONFLICT ("preset_option_id", "locale")
            DO UPDATE SET
              "label" = EXCLUDED."label",
              "short_label" = EXCLUDED."short_label",
              "description" = EXCLUDED."description"
          `,
          [presetOptionId, locale, label],
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_preset_options_category_enabled_order"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "preset_option_locales"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "preset_options"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "config_manifests"`);
  }
}
