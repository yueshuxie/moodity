import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller';
import { ReportController } from './report.controller';
import { AdminService } from './admin.service';
import { CostStatsService } from './cost-stats.service';
import { Report } from './entities/report.entity';
import { AdminAuditLog } from './entities/admin-audit-log.entity';
import { User } from '../user/entities/user.entity';
import { Music } from '../music/entities/music.entity';
import { MusicGenerationJob } from '../music/entities/music-generation-job.entity';
import { ConfigManifest } from '../music/entities/config-manifest.entity';
import { MoodScene } from '../music/entities/mood-scene.entity';
import { MoodSceneLocale } from '../music/entities/mood-scene-locale.entity';
import { PresetOption } from '../music/entities/preset-option.entity';
import { PresetOptionLocale } from '../music/entities/preset-option-locale.entity';
import { CopyrightClaimJob } from '../copyright/entities/copyright-claim-job.entity';
import { CreditRule } from '../credits/entities/credit-rule.entity';
import { CreditsModule } from '../credits/credits.module';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Report,
      AdminAuditLog,
      User,
      Music,
      MusicGenerationJob,
      ConfigManifest,
      MoodScene,
      MoodSceneLocale,
      PresetOption,
      PresetOptionLocale,
      CopyrightClaimJob,
      CreditRule,
    ]),
    forwardRef(() => CreditsModule),
    StorageModule,
  ],
  controllers: [AdminController, ReportController],
  providers: [AdminService, CostStatsService],
  exports: [AdminService, CostStatsService],
})
export class AdminModule {}
