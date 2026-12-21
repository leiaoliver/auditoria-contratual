import { Injectable } from '@nestjs/common';
import type { IsoDate } from '../common/domain/dates.js';
import { ExtractionService, type ExtractionSummary } from '../ai/extraction.service.js';
import { AuditService, type AuditSummary } from '../audit/audit.service.js';
import { IngestionService, type IngestionSummary } from '../ingestion/ingestion.service.js';

export interface PipelineSummary {
  ingestion: IngestionSummary;
  extraction: ExtractionSummary;
  audit: AuditSummary;
}

/**
 * Processamento completo: ingere a origem, propõe eventos a partir dos
 * documentos (pendentes de revisão) e audita. Uma falha da IA não interrompe
 * a auditoria: os cálculos não dependem dela.
 */
@Injectable()
export class PipelineService {
  constructor(
    private readonly ingestion: IngestionService,
    private readonly extraction: ExtractionService,
    private readonly audit: AuditService,
  ) {}

  async run(referenceDate: IsoDate): Promise<PipelineSummary> {
    const ingestion = await this.ingestion.run();
    const extraction = await this.extraction.extractAll();
    const audit = await this.audit.auditAll(referenceDate);
    return { ingestion, extraction, audit };
  }
}
