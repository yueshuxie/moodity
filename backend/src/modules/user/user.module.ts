import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { User } from './entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { CreatorIdentityVault } from './entities/creator-identity-vault.entity';
import { UserWalletBinding } from './entities/user-wallet-binding.entity';
import { SocialModule } from '../social/social.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, RefreshToken, CreatorIdentityVault, UserWalletBinding]),
    SocialModule,
  ],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
