import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { toDbDate, toIsoDate, type IsoDate } from '../common/domain/dates.js';
import { money } from '../common/domain/money.js';
import type { Env } from '../config/env.js';
import { ContractTermsLoader } from '../contracts/contract-terms.loader.js';
import type { InvoiceMovement } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditEngine } from './audit-engine.js';
import type { AuditContext, Finding, MovementFacts } from './rules/audit-rule.js';

export interface AuditSummary {
  contracts: number;
  created: number;
  updated: number;
  removed: number;
  open: number;
}

function toMovementFacts(movement: InvoiceMovement): MovementFacts {
  return {
    id: movement.id,
    idempotencyKey: movement.idempotencyKey,
    docNumber: movement.docNumber,
    type: movement.type,
    issueDate: toIsoDate(movement.issueDate),
    quantity: money(movement.quantity),
    unitPrice: money(movement.unitPrice),
    amount: money(movement.amount),
    bulletinRef: movement.bulletinRef,
    measurementId: movement.measurementId,
  };
}

/** Roda o motor de regras sobre os dados do core e grava as exceções. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: AuditEngine,
    private readonly termsLoader: ContractTermsLoader,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async auditAll(referenceDate: IsoDate): Promise<AuditSummary> {
    const contracts = await this.prisma.contract.findMany({ select: { id: true }, orderBy: { code: 'asc' } });
    const total: AuditSummary = { contracts: 0, created: 0, updated: 0, removed: 0, open: 0 };
    for (const { id } of contracts) {
      const result = await this.auditContract(id, referenceDate);
      total.contracts += 1;
      total.created += result.created;
      total.updated += result.updated;
      total.removed += result.removed;
      total.open += result.open;
    }
    this.logger.log(`Auditoria concluída: ${JSON.stringify(total)}`);
    return total;
  }

  async auditContract(contractId: string, referenceDate: IsoDate): Promise<AuditSummary> {
    const context = await this.loadContext(contractId, referenceDate);
    const findings = this.engine.run(context);
    return this.persist(contractId, findings, referenceDate);
  }

  async loadContext(contractId: string, referenceDate: IsoDate): Promise<AuditContext> {
    const { contract, terms } = await this.termsLoader.load(contractId);
    const [measurements, movements] = await Promise.all([
      this.prisma.measurement.findMany({ where: { contractId }, orderBy: { executionDate: 'asc' } }),
      this.prisma.invoiceMovement.findMany({ where: { contractId }, orderBy: { issueDate: 'asc' } }),
    ]);
    const movementFacts = movements.map(toMovementFacts);

    return {
      contract: { id: contract.id, code: contract.code, category: contract.category },
      terms,
      measurements: measurements.map((m) => ({
        id: m.id,
        bulletinId: m.bulletinId,
        itemCode: m.itemCode,
        executionDate: toIsoDate(m.executionDate),
        approvalDate: m.approvalDate ? toIsoDate(m.approvalDate) : null,
        quantity: money(m.quantity),
        slaPct: m.slaPct === null ? null : money(m.slaPct),
        movements: movementFacts.filter((f) => f.measurementId === m.id),
      })),
      movements: movementFacts,
      referenceDate,
      settings: {
        slaTarget: money(this.config.get('SLA_TARGET_PCT', { infer: true })),
        bulletinToleranceDays: this.config.get('BULLETIN_TOLERANCE_DAYS', { infer: true }),
      },
    };
  }

  /**
   * Cria as exceções novas e atualiza as abertas. Exceção aberta, sem decisão,
   * que a regra não reproduz mais (ex.: evento rejeitado) é removida; as que já
   * têm decisão ficam como registro de auditoria.
   */
  private persist(contractId: string, findings: Finding[], referenceDate: IsoDate): Promise<AuditSummary> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.auditException.findMany({
        where: { contractId },
        select: { id: true, fingerprint: true, status: true, _count: { select: { decisions: true } } },
      });
      const byFingerprint = new Map(existing.map((e) => [e.fingerprint, e]));
      const summary: AuditSummary = { contracts: 1, created: 0, updated: 0, removed: 0, open: 0 };

      for (const finding of findings) {
        const data = {
          contractId,
          ruleCode: finding.ruleCode,
          severity: finding.severity,
          competenceDate: finding.competenceDate ? toDbDate(finding.competenceDate) : null,
          expectedAmount: finding.expected?.toFixed(2) ?? null,
          chargedAmount: finding.charged?.toFixed(2) ?? null,
          difference: finding.difference?.toFixed(2) ?? null,
          calculation: { summary: finding.summary, steps: finding.steps, referenceDate } as object,
          measurementId: finding.measurementId,
          invoiceMovementId: finding.invoiceMovementId,
          contractEventId: finding.contractEventId,
        };
        const current = byFingerprint.get(finding.fingerprint);
        if (!current) {
          await tx.auditException.create({ data: { fingerprint: finding.fingerprint, ...data } });
          summary.created += 1;
        } else if (current.status === 'OPEN') {
          await tx.auditException.update({ where: { id: current.id }, data });
          summary.updated += 1;
        }
      }

      const produced = new Set(findings.map((f) => f.fingerprint));
      const stale = existing.filter((e) => e.status === 'OPEN' && e._count.decisions === 0 && !produced.has(e.fingerprint));
      if (stale.length > 0) {
        await tx.auditException.deleteMany({ where: { id: { in: stale.map((e) => e.id) } } });
        summary.removed = stale.length;
      }

      summary.open = await tx.auditException.count({ where: { contractId, status: 'OPEN' } });
      return summary;
    });
  }
}
