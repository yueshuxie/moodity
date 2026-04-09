import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CopyrightController } from './copyright.controller';
import { CopyrightService } from './copyright.service';
import { RelayerService } from './relayer.service';
import { OtslessClientService } from './otsless-client.service';
import { RMCClientService } from './rmc-client.service';
import { CopyrightClaimJob } from './entities/copyright-claim-job.entity';
import { Music } from '../music/entities/music.entity';
import { User } from '../user/entities/user.entity';
import { UserWalletBinding } from '../user/entities/user-wallet-binding.entity';
import { CreatorIdentityVault } from '../user/entities/creator-identity-vault.entity';
import { CreditsModule } from '../credits/credits.module';

@Module({
  imports: [
    CreditsModule,
    BullModule.registerQueue(
      { name: 'copyright-claim' },
      { name: 'copyright-anchor' },
    ),
    TypeOrmModule.forFeature([
      CopyrightClaimJob,
      Music,
      User,
      UserWalletBinding,
      CreatorIdentityVault,
    ]),
  ],
  controllers: [CopyrightController],
  providers: [CopyrightService, RelayerService, OtslessClientService, RMCClientService],
  exports: [CopyrightService, OtslessClientService, RMCClientService],
})
export class CopyrightModule {}
