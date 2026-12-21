import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { IngestionModule } from '../ingestion/ingestion.module.js';
import { PipelineService } from './pipeline.service.js';

@Module({
  imports: [IngestionModule, AiModule, AuditModule],
  providers: [PipelineService],
  exports: [PipelineService],
})
export class PipelineModule {}
