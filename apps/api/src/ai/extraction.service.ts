import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { toDbDate } from '../common/domain/dates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiGateway } from './ai-gateway.js';
import { toEventDates } from './extraction.mapper.js';
import { validateExtraction } from './extraction.validator.js';
import { P1_SYSTEM, P1_VERSION, extractionSchema, p1User, type ExtractionOutput } from './prompts/p1-extraction.js';

export interface ExtractionSummary {
  documents: number;
  processed: number;
  /** Já extraídos com o mesmo texto, versão de prompt e modelo: a IA não é chamada. */
  skipped: number;
  invalid: number;
  failed: number;
  eventsProposed: number;
  /** Eventos que repetiam um já registrado (ex.: aditivo vindo também da coluna da origem). */
  duplicatesIgnored: number;
  /** Propostas pendentes de uma extração anterior do mesmo documento, substituídas pela nova. */
  superseded: number;
}

// O Genkit valida a saída com um validador de JSON Schema draft-07: o padrão
// do Zod 4 (draft 2020-12) é rejeitado antes mesmo de chamar o modelo.
const { $schema: _dialect, ...jsonSchema } = z.toJSONSchema(extractionSchema, { target: 'draft-7' }) as Record<string, unknown>;

/**
 * Extração incremental de eventos dos documentos do GED. O resultado vira
 * evento PENDING_REVIEW: nada muda no cálculo antes da aprovação humana.
 */
@Injectable()
export class ExtractionService {
  private readonly logger = new Logger(ExtractionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiGateway,
  ) {}

  async extractAll(): Promise<ExtractionSummary> {
    const documents = await this.prisma.legalDocument.findMany({
      where: { content: { not: null } },
      orderBy: { sourceAttachmentId: 'asc' },
    });
    const summary: ExtractionSummary = {
      documents: documents.length,
      processed: 0,
      skipped: 0,
      invalid: 0,
      failed: 0,
      eventsProposed: 0,
      duplicatesIgnored: 0,
      superseded: 0,
    };

    for (const document of documents) {
      const key = { contentHash: document.contentHash!, promptVersion: P1_VERSION, model: this.ai.model };
      const previous = await this.prisma.aiExtraction.findUnique({
        where: { contentHash_promptVersion_model: key },
      });
      // Falha transitória pode ser tentada de novo; sucesso e resposta inválida não.
      if (previous && previous.status !== 'FAILED') {
        summary.skipped += 1;
        continue;
      }

      const startedAt = Date.now();
      try {
        const result = await this.ai.generateStructured(
          { system: P1_SYSTEM, user: p1User(document.type, document.content!) },
          jsonSchema,
        );
        const latencyMs = Date.now() - startedAt;
        const validation = validateExtraction(result.output, document.content!);
        const data = {
          documentId: document.id,
          status: validation.valid ? ('SUCCEEDED' as const) : ('INVALID' as const),
          output: (result.output ?? null) as object,
          error: validation.valid ? null : validation.error,
          inputTokens: result.inputTokens,
          outputTokens: result.outputTokens,
          latencyMs,
        };
        const extraction = await this.prisma.aiExtraction.upsert({
          where: { contentHash_promptVersion_model: key },
          create: { ...key, ...data },
          update: data,
        });
        summary.processed += 1;
        summary.superseded += await this.supersedePending(document.id, extraction.id);

        if (validation.valid) {
          const { created, duplicates } = await this.proposeEvents(document.contractId, extraction.id, validation.output);
          summary.eventsProposed += created;
          summary.duplicatesIgnored += duplicates;
        } else {
          summary.invalid += 1;
        }
        this.logger.log(
          `Extração ${document.fileName}: ${data.status} (${latencyMs} ms, ${result.inputTokens ?? '?'}+${result.outputTokens ?? '?'} tokens, ${this.ai.model}, ${P1_VERSION})`,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await this.prisma.aiExtraction.upsert({
          where: { contentHash_promptVersion_model: key },
          create: { ...key, documentId: document.id, status: 'FAILED', error: message, latencyMs: Date.now() - startedAt },
          update: { status: 'FAILED', error: message, latencyMs: Date.now() - startedAt },
        });
        summary.failed += 1;
        this.logger.warn(`Extração ${document.fileName} falhou: ${message}`);
      }
    }
    return summary;
  }

  /**
   * Uma nova extração do mesmo documento (outro prompt ou modelo) substitui as
   * propostas antigas que ninguém revisou. Elas ficam REJECTED com o motivo,
   * para o histórico; as já revisadas não são tocadas.
   */
  private async supersedePending(documentId: string, extractionId: string): Promise<number> {
    const { count } = await this.prisma.contractEvent.updateMany({
      where: { status: 'PENDING_REVIEW', extraction: { documentId, id: { not: extractionId } } },
      data: {
        status: 'REJECTED',
        reviewedAt: new Date(),
        reviewNote: `Substituído pela extração ${P1_VERSION} com ${this.ai.model}.`,
      },
    });
    return count;
  }

  private async proposeEvents(contractId: string, extractionId: string, output: ExtractionOutput) {
    let created = 0;
    let duplicates = 0;
    for (const event of output.eventos) {
      const dates = toEventDates(event);
      const fields = {
        type: event.tipo,
        effectiveFrom: dates.effectiveFrom ? toDbDate(dates.effectiveFrom) : null,
        effectiveTo: dates.effectiveTo ? toDbDate(dates.effectiveTo) : null,
        amount: event.valor_aditivo,
      };
      const existing = await this.prisma.contractEvent.findFirst({
        where: {
          contractId,
          type: fields.type,
          status: { in: ['APPROVED', 'PENDING_REVIEW'] },
          effectiveFrom: fields.effectiveFrom,
          effectiveTo: fields.effectiveTo,
          amount: fields.amount,
        },
        select: { id: true },
      });
      if (existing) {
        duplicates += 1;
        continue;
      }
      await this.prisma.contractEvent.create({
        data: {
          contractId,
          ...fields,
          status: 'PENDING_REVIEW',
          origin: 'AI_EXTRACTION',
          details: { itens_lpu: event.itens_lpu, alertas: output.alertas },
          literalExcerpt: event.trecho_literal,
          extractionId,
        },
      });
      created += 1;
    }
    return { created, duplicates };
  }
}
