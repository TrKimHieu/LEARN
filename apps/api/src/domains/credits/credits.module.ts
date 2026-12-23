import { Module } from '@nestjs/common';
import { CreditsController } from './presentation/credits.controller';
import { CreditsService } from './application/credits.service';
import { UsageService } from './application/usage.service';
import { UsageCounterRepository } from './infrastructure/repositories/usage-counter.repository';

@Module({
  controllers: [CreditsController],
  providers: [CreditsService, UsageService, UsageCounterRepository],
  exports: [CreditsService, UsageService],
})
export class CreditsModule {}
