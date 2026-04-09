import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { MusicController } from './music.controller';
import { MusicService } from './music.service';
import { MoodSceneCatalogService } from './services/mood-scene-catalog.service';
import { PresetCatalogService } from './services/preset-catalog.service';
import { PresetResolverService } from './services/preset-resolver.service';
import { Music } from './entities/music.entity';
import { MusicVisibilityHistory } from './entities/music-visibility-history.entity';
import { MusicShareLink } from './entities/music-share-link.entity';
import { MusicGenerationJob } from './entities/music-generation-job.entity';
import { ConfigManifest } from './entities/config-manifest.entity';
import { MoodScene } from './entities/mood-scene.entity';
import { MoodSceneLocale } from './entities/mood-scene-locale.entity';
import { PresetOption } from './entities/preset-option.entity';
import { PresetOptionLocale } from './entities/preset-option-locale.entity';
import { MusicFavorite } from '../social/entities/music-favorite.entity';
import { MusicResonance } from '../social/entities/music-resonance.entity';
import { User } from '../user/entities/user.entity';
import { CreditsModule } from '../credits/credits.module';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Music,
      MusicVisibilityHistory,
      MusicShareLink,
      MusicGenerationJob,
      ConfigManifest,
      MoodScene,
      MoodSceneLocale,
      PresetOption,
      PresetOptionLocale,
      MusicFavorite,
      MusicResonance,
      User,
    ]),
    BullModule.registerQueue({
      name: 'music-generation',
    }),
    forwardRef(() => CreditsModule),
    StorageModule,
  ],
  controllers: [MusicController],
  providers: [MusicService, PresetCatalogService, MoodSceneCatalogService, PresetResolverService],
  exports: [MusicService, PresetCatalogService, MoodSceneCatalogService, PresetResolverService],
})
export class MusicModule {}
