import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CreditsController } from './credits.controller';
import { CreditsService } from './credits.service';
import { UserCredits } from './entities/user-credits.entity';
import { CreditHistory } from './entities/credit-history.entity';
import { ReferralCode } from './entities/referral-code.entity';
import { CreditRule } from './entities/credit-rule.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserCredits, CreditHistory, ReferralCode, CreditRule]),
  ],
  controllers: [CreditsController],
  providers: [CreditsService],
  exports: [CreditsService],
})
export class CreditsModule {}
