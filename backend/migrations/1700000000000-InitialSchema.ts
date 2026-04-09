import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 创建 enum 类型
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "user_role_enum" AS ENUM('user', 'admin');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "creator_info_storage_mode_enum" AS ENUM('local_only', 'server_encrypted');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "music_visibility_enum" AS ENUM('Private', 'Shared', 'Public');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "moderation_status_enum" AS ENUM('Normal', 'PendingReview', 'Blocked', 'Removed');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "generation_job_status_enum" AS ENUM('queued', 'generating', 'uploading', 'succeeded', 'failed');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "copyright_claim_status_enum" AS ENUM('claim_requested', 'processing', 'claimed', 'anchored', 'failed');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "operator_type_enum" AS ENUM('user', 'admin', 'system');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "report_target_type_enum" AS ENUM('music', 'user', 'comment');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "report_status_enum" AS ENUM('pending', 'reviewing', 'resolved', 'dismissed');
      EXCEPTION
        WHEN duplicate_object THEN null;
      END $$;
    `);

    // 创建 users 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "email" character varying NOT NULL,
        "passwordHash" character varying NOT NULL,
        "name" character varying NOT NULL,
        "avatar" character varying,
        "bio" character varying,
        "role" "user_role_enum" NOT NULL DEFAULT 'user',
        "musicCount" integer NOT NULL DEFAULT 0,
        "certifiedCount" integer NOT NULL DEFAULT 0,
        "favoriteCount" integer NOT NULL DEFAULT 0,
        "followersCount" integer NOT NULL DEFAULT 0,
        "followingCount" integer NOT NULL DEFAULT 0,
        "creatorInfoStorageMode" "creator_info_storage_mode_enum" NOT NULL DEFAULT 'local_only',
        "creatorInfoBackupUpdatedAt" TIMESTAMP,
        "hasSetupCreatorInfo" boolean NOT NULL DEFAULT false,
        "isActive" boolean NOT NULL DEFAULT true,
        "walletAddress" character varying,
        "lastLoginAt" TIMESTAMP,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "PK_users" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_users_email" ON "users" ("email")`);

    // 创建 refresh_tokens 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "refresh_tokens" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "userId" uuid NOT NULL,
        "tokenHash" character varying NOT NULL,
        "expiresAt" TIMESTAMP NOT NULL,
        "revoked" boolean NOT NULL DEFAULT false,
        "revokedAt" TIMESTAMP,
        "revokedReason" character varying,
        "deviceInfo" character varying,
        "ipAddress" character varying,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_refresh_tokens" PRIMARY KEY ("id"),
        CONSTRAINT "FK_refresh_tokens_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_refresh_tokens_userId" ON "refresh_tokens" ("userId")`);

    // 创建 creator_identity_vault 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "creator_identity_vault" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "userId" uuid NOT NULL,
        "storageMode" "creator_info_storage_mode_enum" NOT NULL,
        "encryptedPayload" text,
        "identityHash" character varying,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMP,
        CONSTRAINT "PK_creator_identity_vault" PRIMARY KEY ("id"),
        CONSTRAINT "FK_creator_identity_vault_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_creator_identity_vault_userId" UNIQUE ("userId")
      )
    `);

    // 创建 user_wallet_bindings 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_wallet_bindings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "userId" uuid NOT NULL,
        "walletAddress" character varying NOT NULL,
        "isVerified" boolean NOT NULL DEFAULT false,
        "verifiedAt" TIMESTAMP,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_wallet_bindings" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_wallet_bindings_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_user_wallet_bindings_walletAddress" UNIQUE ("walletAddress")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_user_wallet_bindings_walletAddress" ON "user_wallet_bindings" ("walletAddress")`);

    // 创建 musics 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "musics" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "authorId" uuid NOT NULL,
        "title" character varying NOT NULL,
        "description" text NOT NULL,
        "tags" text[] NOT NULL DEFAULT '{}',
        "duration" integer NOT NULL,
        "audioUrl" character varying,
        "cdnUrl" character varying,
        "storageKey" character varying,
        "visibility" "music_visibility_enum" NOT NULL DEFAULT 'Private',
        "moderationStatus" "moderation_status_enum" NOT NULL DEFAULT 'Normal',
        "resonanceCount" integer NOT NULL DEFAULT 0,
        "favoriteCount" integer NOT NULL DEFAULT 0,
        "playCount" integer NOT NULL DEFAULT 0,
        "emotionColor" character varying,
        "isCertified" boolean NOT NULL DEFAULT false,
        "certificateId" character varying,
        "publishedAt" TIMESTAMP,
        "generationJobId" character varying,
        "provider" character varying,
        "generationCost" numeric(10,4),
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_musics" PRIMARY KEY ("id"),
        CONSTRAINT "FK_musics_author" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_musics_authorId" ON "musics" ("authorId")`);

    // 创建 music_generation_jobs 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "music_generation_jobs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "userId" uuid NOT NULL,
        "musicId" character varying,
        "status" "generation_job_status_enum" NOT NULL DEFAULT 'queued',
        "prompt" text NOT NULL,
        "emotionTag" character varying,
        "scenePreset" character varying,
        "advancedConfig" jsonb,
        "provider" character varying,
        "providerResponse" jsonb,
        "cost" numeric(10,4),
        "durationMs" integer,
        "errorMessage" character varying,
        "retryCount" integer NOT NULL DEFAULT 0,
        "startedAt" TIMESTAMP,
        "completedAt" TIMESTAMP,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_music_generation_jobs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_music_generation_jobs_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_music_generation_jobs_userId" ON "music_generation_jobs" ("userId")`);

    // 创建 music_visibility_history 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "music_visibility_history" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "musicId" uuid NOT NULL,
        "fromStatus" "music_visibility_enum" NOT NULL,
        "toStatus" "music_visibility_enum" NOT NULL,
        "changedBy" character varying NOT NULL,
        "operatorType" "operator_type_enum" NOT NULL DEFAULT 'user',
        "reason" character varying,
        "changedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_music_visibility_history" PRIMARY KEY ("id"),
        CONSTRAINT "FK_music_visibility_history_music" FOREIGN KEY ("musicId") REFERENCES "musics"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_music_visibility_history_musicId" ON "music_visibility_history" ("musicId")`);

    // 创建 music_share_links 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "music_share_links" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "musicId" uuid NOT NULL,
        "shareTokenHash" character varying NOT NULL,
        "createdBy" character varying NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "revokedAt" TIMESTAMP,
        "sourceStatsEnabled" boolean NOT NULL DEFAULT true,
        "accessCount" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_music_share_links" PRIMARY KEY ("id"),
        CONSTRAINT "FK_music_share_links_music" FOREIGN KEY ("musicId") REFERENCES "musics"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_music_share_links_musicId" ON "music_share_links" ("musicId")`);

    // 创建 music_resonances 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "music_resonances" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "userId" uuid NOT NULL,
        "musicId" uuid NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_music_resonances" PRIMARY KEY ("id"),
        CONSTRAINT "FK_music_resonances_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_music_resonances_music" FOREIGN KEY ("musicId") REFERENCES "musics"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_music_resonances_userId_musicId" UNIQUE ("userId", "musicId")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_music_resonances_userId" ON "music_resonances" ("userId")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_music_resonances_musicId" ON "music_resonances" ("musicId")`);

    // 创建 music_favorites 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "music_favorites" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "userId" uuid NOT NULL,
        "musicId" uuid NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_music_favorites" PRIMARY KEY ("id"),
        CONSTRAINT "FK_music_favorites_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_music_favorites_music" FOREIGN KEY ("musicId") REFERENCES "musics"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_music_favorites_userId_musicId" UNIQUE ("userId", "musicId")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_music_favorites_userId" ON "music_favorites" ("userId")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_music_favorites_musicId" ON "music_favorites" ("musicId")`);

    // 创建 user_follows 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_follows" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "followerId" uuid NOT NULL,
        "followingId" uuid NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_follows" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_follows_follower" FOREIGN KEY ("followerId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_user_follows_following" FOREIGN KEY ("followingId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_user_follows_followerId_followingId" UNIQUE ("followerId", "followingId")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_user_follows_followerId" ON "user_follows" ("followerId")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_user_follows_followingId" ON "user_follows" ("followingId")`);

    // 创建 copyright_claim_jobs 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "copyright_claim_jobs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "musicId" uuid NOT NULL,
        "userId" uuid NOT NULL,
        "ruid" character varying NOT NULL,
        "auid" character varying NOT NULL,
        "puid" character varying NOT NULL,
        "walletAddress" character varying NOT NULL,
        "status" "copyright_claim_status_enum" NOT NULL DEFAULT 'claim_requested',
        "claimTxHash" character varying,
        "claimBlockNumber" bigint,
        "claimTimestamp" TIMESTAMP,
        "batchId" character varying,
        "batchRoot" character varying,
        "merkleProof" jsonb,
        "btcTxHash" character varying,
        "btcBlockHeight" bigint,
        "btcBlockHash" character varying,
        "btcTimestamp" bigint,
        "otsProof" text,
        "certificateId" character varying,
        "errorMessage" character varying,
        "retryCount" integer NOT NULL DEFAULT 0,
        "completedAt" TIMESTAMP,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_copyright_claim_jobs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_copyright_claim_jobs_music" FOREIGN KEY ("musicId") REFERENCES "musics"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_copyright_claim_jobs_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "UQ_copyright_claim_jobs_ruid" UNIQUE ("ruid")
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_copyright_claim_jobs_musicId" ON "copyright_claim_jobs" ("musicId")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_copyright_claim_jobs_userId" ON "copyright_claim_jobs" ("userId")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_copyright_claim_jobs_ruid" ON "copyright_claim_jobs" ("ruid")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_copyright_claim_jobs_auid" ON "copyright_claim_jobs" ("auid")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_copyright_claim_jobs_puid" ON "copyright_claim_jobs" ("puid")`);

    // 创建 reports 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "reports" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "reporterId" uuid NOT NULL,
        "targetType" "report_target_type_enum" NOT NULL,
        "targetId" character varying NOT NULL,
        "reason" character varying NOT NULL,
        "description" text,
        "status" "report_status_enum" NOT NULL DEFAULT 'pending',
        "handledBy" character varying,
        "handleNote" text,
        "handledAt" TIMESTAMP,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_reports" PRIMARY KEY ("id"),
        CONSTRAINT "FK_reports_reporter" FOREIGN KEY ("reporterId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_reports_reporterId" ON "reports" ("reporterId")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_reports_targetId" ON "reports" ("targetId")`);

    // 创建 admin_audit_logs 表
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "admin_audit_logs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "adminId" uuid NOT NULL,
        "action" character varying NOT NULL,
        "targetType" character varying,
        "targetId" character varying,
        "details" jsonb,
        "ipAddress" character varying,
        "userAgent" character varying,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_admin_audit_logs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_admin_audit_logs_admin" FOREIGN KEY ("adminId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_admin_audit_logs_adminId" ON "admin_audit_logs" ("adminId")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_admin_audit_logs_targetId" ON "admin_audit_logs" ("targetId")`);

    // 启用 uuid-ossp 扩展
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "admin_audit_logs" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reports" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "copyright_claim_jobs" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_follows" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "music_favorites" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "music_resonances" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "music_share_links" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "music_visibility_history" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "music_generation_jobs" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "musics" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_wallet_bindings" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "creator_identity_vault" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "refresh_tokens" CASCADE`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users" CASCADE`);

    await queryRunner.query(`DROP TYPE IF EXISTS "report_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "report_target_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "operator_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "copyright_claim_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "generation_job_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "moderation_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "music_visibility_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "creator_info_storage_mode_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "user_role_enum"`);
  }
}
