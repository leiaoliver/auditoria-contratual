import { Module } from '@nestjs/common';
import { AiModule } from './ai/ai.module.js';
import { AuditModule } from './audit/audit.module.js';
import { BalanceModule } from './balance/balance.module.js';
import { ContractEventsController } from './contract-events/contract-events.controller.js';
import { ContractEventsService } from './contract-events/contract-events.service.js';
import { AssistantService } from './contracts/assistant.service.js';
import { ContractsController } from './contracts/contracts.controller.js';
import { ContractsService } from './contracts/contracts.service.js';
import { ExceptionsController } from './exceptions/exceptions.controller.js';
import { ExceptionsService } from './exceptions/exceptions.service.js';

/** Endpoints do BFF consumidos pelo cockpit. */
@Module({
  imports: [AiModule, AuditModule, BalanceModule],
  controllers: [ContractsController, ExceptionsController, ContractEventsController],
  providers: [ContractsService, AssistantService, ExceptionsService, ContractEventsService],
})
export class HttpModule {}
