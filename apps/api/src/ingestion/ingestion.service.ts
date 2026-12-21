import { Injectable, Logger } from '@nestjs/common';
import { toDbDate } from '../common/domain/dates.js';
import { money } from '../common/domain/money.js';
import { BalanceService } from '../balance/balance.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  contractRowHash,
  diffContract,
  invoiceKeys,
  normalizeContract,
  sha256,
  signedAmount,
  type NormalizedContract,
} from './ingestion.mapper.js';
import type { AttachmentRow, ContractRow, InvoiceRow, LpuRow, MeasurementRow } from './source-rows.js';

export interface IngestionSummary {
  contracts: number;
  snapshotsCreated: number;
  eventsCreated: number;
  lpuPrices: number;
  measurements: number;
  invoiceMovementsCreated: number;
  documents: number;
  /** Linhas que apontam para contrato inexistente (a LPU não tem FK na origem). */
  orphanRows: number;
}

/**
 * Leva os dados do schema `source` (somente leitura: só SELECT) para o `core`.
 * Pode rodar quantas vezes for preciso: cada registro tem a chave da origem.
 */
@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly balance: BalanceService,
  ) {}

  async run(): Promise<IngestionSummary> {
    const summary: IngestionSummary = {
      contracts: 0,
      snapshotsCreated: 0,
      eventsCreated: 0,
      lpuPrices: 0,
      measurements: 0,
      invoiceMovementsCreated: 0,
      documents: 0,
      orphanRows: 0,
    };

    const contractIds = await this.ingestContracts(summary);
    await this.ingestLpu(contractIds, summary);
    const measurementIds = await this.ingestMeasurements(contractIds, summary);
    await this.ingestInvoices(contractIds, measurementIds, summary);
    await this.ingestDocuments(contractIds, summary);

    this.logger.log(`Ingestão concluída: ${JSON.stringify(summary)}`);
    return summary;
  }

  private async ingestContracts(summary: IngestionSummary): Promise<Map<string, string>> {
    const rows = await this.prisma.$queryRaw<ContractRow[]>`
      SELECT * FROM source.tb_contratos_mestre ORDER BY cd_contrato`;
    const ids = new Map<string, string>();

    for (const row of rows) {
      const current = normalizeContract(row);
      const rowHash = contractRowHash(current);

      await this.prisma.$transaction(async (tx) => {
        const contract = await tx.contract.upsert({
          where: { code: current.code },
          create: {
            code: current.code,
            category: current.category,
            regional: current.regional,
            startDate: toDbDate(current.startDate),
            originalEndDate: toDbDate(current.originalEndDate),
            initialCeiling: current.initialCeiling,
          },
          update: {
            category: current.category,
            regional: current.regional,
            startDate: toDbDate(current.startDate),
            originalEndDate: toDbDate(current.originalEndDate),
            initialCeiling: current.initialCeiling,
          },
        });
        ids.set(current.code, contract.id);

        const last = await tx.contractSnapshot.findFirst({
          where: { contractId: contract.id },
          orderBy: { ingestedAt: 'desc' },
        });
        if (last?.rowHash === rowHash) return;

        const snapshot = await tx.contractSnapshot.create({
          data: { contractId: contract.id, rowHash, payload: current as object },
        });
        summary.snapshotsCreated += 1;

        const previous = (last?.payload ?? null) as NormalizedContract | null;
        for (const event of diffContract(previous, current)) {
          await tx.contractEvent.create({
            data: {
              contractId: contract.id,
              type: event.type,
              // Vem de coluna estruturada do sistema de registro: não passa por revisão.
              status: 'APPROVED',
              origin: 'SOURCE_COLUMNS',
              effectiveTo: event.effectiveTo ? toDbDate(event.effectiveTo) : null,
              amount: event.amount,
              details: event.details as object,
              snapshotId: snapshot.id,
            },
          });
          summary.eventsCreated += 1;
        }
      });
    }

    summary.contracts = rows.length;
    return ids;
  }

  private async ingestLpu(contractIds: Map<string, string>, summary: IngestionSummary): Promise<void> {
    const rows = await this.prisma.$queryRaw<LpuRow[]>`
      SELECT id_seq, cd_contrato, cd_item_servico, vl_unitario,
             dt_inicio_vigencia::text AS dt_inicio_vigencia,
             dt_fim_vigencia::text AS dt_fim_vigencia,
             nr_aditivo_origem
      FROM source.tb_itens_lpu_origem ORDER BY id_seq`;

    for (const row of rows) {
      const contractId = contractIds.get(row.cd_contrato);
      if (!contractId) {
        summary.orphanRows += 1;
        continue;
      }
      const data = {
        contractId,
        itemCode: row.cd_item_servico,
        unitPrice: money(row.vl_unitario).toFixed(),
        validFrom: toDbDate(row.dt_inicio_vigencia),
        validTo: row.dt_fim_vigencia ? toDbDate(row.dt_fim_vigencia) : null,
        amendmentNumber: row.nr_aditivo_origem,
      };
      await this.prisma.lpuPrice.upsert({
        where: { sourceSeqId: row.id_seq },
        create: { sourceSeqId: row.id_seq, ...data },
        update: data,
      });
    }
    summary.lpuPrices = rows.length - summary.orphanRows;
  }

  private async ingestMeasurements(
    contractIds: Map<string, string>,
    summary: IngestionSummary,
  ): Promise<Map<string, string>> {
    const rows = await this.prisma.$queryRaw<MeasurementRow[]>`
      SELECT id_boletim, cd_contrato, cd_item_servico,
             dt_execucao_servico::text AS dt_execucao_servico,
             dt_aprovacao_campo::text AS dt_aprovacao_campo,
             qtd_medida, pct_sla_atingido
      FROM source.tb_medicoes_campo ORDER BY id_boletim`;
    const ids = new Map<string, string>();

    for (const row of rows) {
      const contractId = contractIds.get(row.cd_contrato);
      if (!contractId) {
        summary.orphanRows += 1;
        continue;
      }
      const data = {
        contractId,
        itemCode: row.cd_item_servico,
        executionDate: toDbDate(row.dt_execucao_servico),
        approvalDate: row.dt_aprovacao_campo ? toDbDate(row.dt_aprovacao_campo) : null,
        quantity: money(row.qtd_medida).toFixed(),
        slaPct: row.pct_sla_atingido === null ? null : money(row.pct_sla_atingido).toFixed(),
      };
      const measurement = await this.prisma.measurement.upsert({
        where: { bulletinId: row.id_boletim },
        create: { bulletinId: row.id_boletim, ...data },
        update: data,
        select: { id: true },
      });
      ids.set(row.id_boletim, measurement.id);
      summary.measurements += 1;
    }
    return ids;
  }

  private async ingestInvoices(
    contractIds: Map<string, string>,
    measurementIds: Map<string, string>,
    summary: IngestionSummary,
  ): Promise<void> {
    // A ordem só importa para o ordinal entre linhas idênticas, que são indistinguíveis.
    const rows = await this.prisma.$queryRaw<InvoiceRow[]>`
      SELECT nr_doc_miro, cd_contrato, id_boletim_ref, tp_movimento,
             dt_emissao_nf::text AS dt_emissao_nf,
             qtd_faturada, vl_unitario_cobrado, vl_total_movimento
      FROM source.tb_faturas_sap
      ORDER BY dt_emissao_nf, nr_doc_miro, tp_movimento, vl_total_movimento`;

    for (const { row, key } of invoiceKeys(rows)) {
      const contractId = contractIds.get(row.cd_contrato);
      if (!contractId) {
        summary.orphanRows += 1;
        continue;
      }
      const sign = row.tp_movimento === 'ESTORNO' ? -1 : 1;
      const result = await this.balance.register({
        idempotencyKey: key,
        contractId,
        docNumber: row.nr_doc_miro,
        bulletinRef: row.id_boletim_ref,
        measurementId: row.id_boletim_ref ? (measurementIds.get(row.id_boletim_ref) ?? null) : null,
        type: row.tp_movimento,
        issueDate: row.dt_emissao_nf,
        quantity: money(row.qtd_faturada).abs().times(sign),
        unitPrice: money(row.vl_unitario_cobrado),
        amount: signedAmount(row.tp_movimento, row.vl_total_movimento),
      });
      if (result.inserted) summary.invoiceMovementsCreated += 1;
    }

    // Boletim que chegou depois da fatura: liga o lançamento à medição.
    await this.prisma.$executeRaw`
      UPDATE core.invoice_movements im SET measurement_id = m.id
      FROM core.measurements m
      WHERE im.measurement_id IS NULL AND im.bulletin_ref = m.bulletin_id`;
  }

  private async ingestDocuments(contractIds: Map<string, string>, summary: IngestionSummary): Promise<void> {
    const rows = await this.prisma.$queryRaw<AttachmentRow[]>`
      SELECT id_anexo, cd_contrato, tp_documento, nm_arquivo,
             to_char(dt_upload, 'YYYY-MM-DD"T"HH24:MI:SS') AS dt_upload,
             conteudo_extraido_txt
      FROM source.tb_anexos_ged ORDER BY id_anexo`;

    for (const row of rows) {
      const contractId = contractIds.get(row.cd_contrato);
      if (!contractId) {
        summary.orphanRows += 1;
        continue;
      }
      const data = {
        contractId,
        type: row.tp_documento,
        fileName: row.nm_arquivo,
        uploadedAt: new Date(`${row.dt_upload}Z`),
        content: row.conteudo_extraido_txt,
        // A origem não controla hash; ele decide se a IA precisa reprocessar o texto.
        contentHash: row.conteudo_extraido_txt === null ? null : sha256(row.conteudo_extraido_txt),
      };
      await this.prisma.legalDocument.upsert({
        where: { sourceAttachmentId: row.id_anexo },
        create: { sourceAttachmentId: row.id_anexo, ...data },
        update: data,
      });
      summary.documents += 1;
    }
  }
}
