import { Module } from '@nestjs/common';
import { BalanceModule } from '../balance/balance.module.js';
import { IngestionService } from './ingestion.service.js';

@Module({
  imports: [BalanceModule],
  providers: [IngestionService],
  exports: [IngestionService],
})
export class IngestionModule {}
