import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AiGateway } from '../ai/ai-gateway.js';
import { P2_SYSTEM, p2User } from '../ai/prompts/p2-notification.js';
import { regionalFilter, type Action, type AppAbility } from '../auth/ability.factory.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { toIsoDate } from '../common/domain/dates.js';
import { formatMoney, money } from '../common/domain/money.js';
import type { CreatedDecisionView, ExceptionSummaryView, WorkspaceView } from '../common/http/representations.js';
import { toContractTerms } from '../contracts/contract-terms.loader.js';
import { resolveAt } from '../contracts/temporal-resolver.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const amount = (value: { toString(): string } | null) => (value === null ? null : formatMoney(money(value)));

/** Tipo de evento cuja cláusula fundamenta a regra, quando a exceção não aponta um evento. */
const clauseEventType: Record<string, 'ADITIVO_LPU' | 'ADITIVO_VALOR' | undefined> = {
  BILLING_DIVERGENCE: 'ADITIVO_LPU',
  CEILING_EXCEEDED: 'ADITIVO_VALOR',
};

const include = {
  contract: { select: { id: true, code: true, category: true, regional: true } },
  measurement: { select: { bulletinId: true, itemCode: true } },
  invoiceMovement: { select: { docNumber: true, type: true } },
} satisfies Prisma.AuditExceptionInclude;

type ExceptionRow = Prisma.AuditExceptionGetPayload<{ include: typeof include }>;

export interface ExceptionFilters {
  status?: 'OPEN' | 'CONFIRMED' | 'DISMISSED';
  severity?: 'LOW' | 'MEDIUM' | 'HIGH';
  contract?: string;
  rule?: string;
  sort: string;
  page: number;
  pageSize: number;
}

export type DecisionInput =
  | { outcome: 'CONFIRMED'; comment?: string; notificationDraft?: string }
  | {
      outcome: 'REJECTED';
      rejectionReason: 'EVENT_NOT_CONSIDERED' | 'SOURCE_DATA_ERROR' | 'WITHIN_TOLERANCE' | 'DUPLICATE_ALERT' | 'OTHER';
      comment: string;
    };

@Injectable()
export class ExceptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiGateway,
  ) {}

  private accessible(ability: AppAbility, action: Action): Prisma.AuditExceptionWhereInput {
    return { contract: regionalFilter(ability, action, 'AuditException') };
  }

  private present(row: ExceptionRow): ExceptionSummaryView {
    const calculation = row.calculation as { summary?: string };
    return {
      id: row.id,
      ruleCode: row.ruleCode,
      severity: row.severity,
      status: row.status,
      summary: calculation.summary ?? null,
      competenceDate: row.competenceDate ? toIsoDate(row.competenceDate) : null,
      expectedAmount: amount(row.expectedAmount),
      chargedAmount: amount(row.chargedAmount),
      difference: amount(row.difference),
      contract: { code: row.contract.code, category: row.contract.category, regional: row.contract.regional },
      measurement: row.measurement ? { bulletinId: row.measurement.bulletinId, itemCode: row.measurement.itemCode } : null,
      invoice: row.invoiceMovement ? { docNumber: row.invoiceMovement.docNumber, type: row.invoiceMovement.type } : null,
      createdAt: row.createdAt.toISOString(),
      _links: {
        self: { href: `/exceptions/${row.id}` },
        contract: { href: `/contracts/${row.contract.code}` },
      },
    };
  }

  async list(ability: AppAbility, filters: ExceptionFilters): Promise<{ data: ExceptionSummaryView[]; total: number }> {
    const where: Prisma.AuditExceptionWhereInput = {
      AND: [this.accessible(ability, 'read'), filters.contract ? { contract: { code: filters.contract } } : {}],
      status: filters.status,
      severity: filters.severity,
      ruleCode: filters.rule,
    };
    const direction = filters.sort.startsWith('-') ? 'desc' : 'asc';
    const field = filters.sort.replace(/^-/, '') as 'createdAt' | 'severity' | 'difference' | 'competenceDate';
    const [rows, total] = await Promise.all([
      this.prisma.auditException.findMany({
        where,
        include,
        // Só colunas opcionais aceitam `nulls`; severidade segue a ordem do enum (LOW < MEDIUM < HIGH).
        orderBy: [
          field === 'difference' || field === 'competenceDate'
            ? { [field]: { sort: direction, nulls: 'last' } }
            : { [field]: direction },
          { id: 'asc' },
        ],
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
      this.prisma.auditException.count({ where }),
    ]);
    return { data: rows.map((r) => this.present(r)), total };
  }

  private async findAccessible(ability: AppAbility, id: string, action: Action) {
    const row = await this.prisma.auditException.findFirst({
      where: { id, ...this.accessible(ability, action) },
      include: {
        ...include,
        contractEvent: true,
        decisions: { include: { user: { select: { name: true } } }, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!row) throw new NotFoundException('Exceção não encontrada.');
    return row;
  }

  /** Workspace: memória de cálculo, cláusula literal e decisões. A minuta vem em streaming à parte. */
  async workspace(ability: AppAbility, id: string): Promise<WorkspaceView> {
    const row = await this.findAccessible(ability, id, 'read');
    // Gravado pelo motor de regras (AuditService.persist) com este formato.
    const calculation = row.calculation as unknown as WorkspaceView['calculation'];
    const contract = await this.prisma.contract.findUniqueOrThrow({
      where: { id: row.contractId },
      include: { events: true, lpuPrices: true },
    });
    const competence = row.competenceDate ? toIsoDate(row.competenceDate) : null;
    const state = competence ? resolveAt(toContractTerms(contract, contract.events, contract.lpuPrices), competence) : null;

    return {
      ...this.present(row),
      calculation,
      stateAtCompetence: state && {
        situation: state.situation,
        termStart: state.termStart,
        termEnd: state.termEnd,
        cutoffDate: state.cutoffDate,
        ceiling: formatMoney(state.ceiling),
      },
      clause: await this.clauseFor(row),
      decisions: row.decisions.map((d) => ({
        id: d.id,
        outcome: d.outcome,
        rejectionReason: d.rejectionReason,
        comment: d.comment,
        decidedBy: d.user.name,
        createdAt: d.createdAt.toISOString(),
      })),
      _links: {
        self: { href: `/exceptions/${row.id}` },
        contract: { href: `/contracts/${row.contract.code}` },
        timeline: { href: `/contracts/${row.contract.code}/timeline${competence ? `?competencia=${competence}` : ''}` },
        notificationDraft: { href: `/exceptions/${row.id}/notification-draft` },
        decisions: { href: `/exceptions/${row.id}/decisions`, method: 'POST' },
      },
    };
  }

  /** Cláusula literal que fundamenta a exceção: do evento, do aditivo relacionado ou do contrato. */
  private async clauseFor(
    row: ExceptionRow & { contractEvent: { id: string; literalExcerpt: string | null; status: string } | null },
  ): Promise<WorkspaceView['clause']> {
    if (row.contractEvent?.literalExcerpt) {
      return {
        text: row.contractEvent.literalExcerpt,
        source: { kind: 'CONTRACT_EVENT', id: row.contractEvent.id, status: row.contractEvent.status },
      };
    }
    const eventType = clauseEventType[row.ruleCode];
    if (eventType) {
      const event = await this.prisma.contractEvent.findFirst({
        where: { contractId: row.contractId, type: eventType, literalExcerpt: { not: null }, status: { not: 'REJECTED' } },
        orderBy: { createdAt: 'desc' },
      });
      if (event?.literalExcerpt) {
        return { text: event.literalExcerpt, source: { kind: 'CONTRACT_EVENT', id: event.id, status: event.status } };
      }
    }
    const document = await this.prisma.legalDocument.findFirst({
      where: { contractId: row.contractId, content: { not: null } },
      orderBy: [{ type: 'asc' }, { uploadedAt: 'desc' }],
    });
    return document
      ? { text: document.content!, source: { kind: 'LEGAL_DOCUMENT', id: document.id, fileName: document.fileName } }
      : null;
  }

  async prepareDraft(ability: AppAbility, id: string) {
    const workspace = await this.workspace(ability, id);
    const calculationJson = JSON.stringify({
      contrato: workspace.contract.code,
      regra: workspace.ruleCode,
      resumo: workspace.summary,
      competencia: workspace.competenceDate,
      valor_esperado: workspace.expectedAmount,
      valor_cobrado: workspace.chargedAmount,
      diferenca: workspace.difference,
      passos: workspace.calculation.steps,
    });
    return { system: P2_SYSTEM, user: p2User(calculationJson, workspace.clause?.text ?? null) };
  }

  streamDraft(prompt: { system: string; user: string }, signal?: AbortSignal) {
    return this.ai.streamText(prompt, signal);
  }

  /**
   * Registra a decisão e fecha a exceção na mesma transação. A troca de status
   * só acontece se ela ainda estiver OPEN: duas decisões simultâneas não passam.
   */
  async decide(ability: AppAbility, user: AuthenticatedUser, id: string, input: DecisionInput): Promise<CreatedDecisionView> {
    const row = await this.findAccessible(ability, id, 'decide');
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.auditException.updateMany({
        where: { id: row.id, status: 'OPEN' },
        data: { status: input.outcome === 'CONFIRMED' ? 'CONFIRMED' : 'DISMISSED' },
      });
      if (count === 0) throw new ConflictException('A exceção já foi decidida.');

      const decision = await tx.decision.create({
        data: {
          exceptionId: row.id,
          userId: user.id,
          outcome: input.outcome,
          rejectionReason: input.outcome === 'REJECTED' ? input.rejectionReason : null,
          comment: input.comment ?? null,
          notificationDraft: input.outcome === 'CONFIRMED' ? (input.notificationDraft ?? null) : null,
        },
      });
      return {
        id: decision.id,
        exceptionId: row.id,
        outcome: decision.outcome,
        rejectionReason: decision.rejectionReason,
        comment: decision.comment,
        decidedBy: user.name,
        createdAt: decision.createdAt.toISOString(),
        _links: {
          self: { href: `/exceptions/${row.id}/decisions/${decision.id}` },
          exception: { href: `/exceptions/${row.id}` },
        },
      };
    });
  }
}
