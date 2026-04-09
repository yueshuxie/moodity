import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SocialController } from './social.controller';
import { SocialService } from './social.service';
import { MusicResonance } from './entities/music-resonance.entity';
import { MusicFavorite } from './entities/music-favorite.entity';
import { UserFollow } from './entities/user-follow.entity';
import { Music } from '../music/entities/music.entity';
import { User } from '../user/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([MusicResonance, MusicFavorite, UserFollow, Music, User]),
  ],
  controllers: [SocialController],
  providers: [SocialService],
  exports: [SocialService],
})
export class SocialModule {}
