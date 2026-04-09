import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { MusicGenerationProcessor } from './processors/music-generation.processor';
import {
  CopyrightClaimProcessor,
  CopyrightAnchorProcessor,
} from './processors/copyright-claim.processor';
import { AudioUploadProcessor } from './processors/audio-upload.processor';

// Entities
import { MusicGenerationJob } from '../modules/music/entities/music-generation-job.entity';
import { Music } from '../modules/music/entities/music.entity';
import { MusicVisibilityHistory } from '../modules/music/entities/music-visibility-history.entity';
import { MusicShareLink } from '../modules/music/entities/music-share-link.entity';
import { CopyrightClaimJob } from '../modules/copyright/entities/copyright-claim-job.entity';
import { User } from '../modules/user/entities/user.entity';
import { UserWalletBinding } from '../modules/user/entities/user-wallet-binding.entity';
import { RefreshToken } from '../modules/user/entities/refresh-token.entity';
import { CreatorIdentityVault } from '../modules/user/entities/creator-identity-vault.entity';
import { MusicResonance } from '../modules/social/entities/music-resonance.entity';
import { MusicFavorite } from '../modules/social/entities/music-favorite.entity';
import { UserFollow } from '../modules/social/entities/user-follow.entity';

// Services
import { MusicProviderFactory } from '../providers/music-provider.factory';
import { StorageService } from '../modules/storage/storage.service';
import { CopyrightService } from '../modules/copyright/copyright.service';
import { RelayerService } from '../modules/copyright/relayer.service';
import { OtslessClientService } from '../modules/copyright/otsless-client.service';
import { RMCClientService } from '../modules/copyright/rmc-client.service';
import { RedisService } from '../providers/redis.service';
import { CreditsModule } from '../modules/credits/credits.module';
import { CreditsService } from '../modules/credits/credits.service';
import { UserCredits } from '../modules/credits/entities/user-credits.entity';
import { CreditHistory } from '../modules/credits/entities/credit-history.entity';
import { ReferralCode } from '../modules/credits/entities/referral-code.entity';
import { CreditRule } from '../modules/credits/entities/credit-rule.entity';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get('REDIS_HOST', 'localhost'),
          port: configService.get('REDIS_PORT', 6379),
          password: configService.get('REDIS_PASSWORD'),
        },
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
          removeOnComplete: {
            count: 1000,
            age: 7 * 24 * 3600, // 7 days
          },
          removeOnFail: {
            count: 5000,
            age: 30 * 24 * 3600, // 30 days
          },
        },
      }),
      inject: [ConfigService],
    }),

    // 注册队列
    BullModule.registerQueue(
      { name: 'music-generation' },
      { name: 'audio-upload' },
      { name: 'copyright-claim' },
      { name: 'copyright-anchor' },
    ),

    // TypeORM entities
    TypeOrmModule.forFeature([
      MusicGenerationJob,
      Music,
      MusicVisibilityHistory,
      MusicShareLink,
      CopyrightClaimJob,
      User,
      UserWalletBinding,
      RefreshToken,
      CreatorIdentityVault,
      MusicResonance,
      MusicFavorite,
      UserFollow,
      UserCredits,
      CreditHistory,
      ReferralCode,
      CreditRule,
    ]),
    forwardRef(() => CreditsModule),
  ],
  providers: [
    MusicGenerationProcessor,
    CopyrightClaimProcessor,
    CopyrightAnchorProcessor,
    AudioUploadProcessor,
    // Required services
    MusicProviderFactory,
    StorageService,
    CopyrightService,
    RelayerService,
    OtslessClientService,
    RMCClientService,
    RedisService,
    CreditsService,
  ],
  exports: [],
})
export class JobsModule {}
