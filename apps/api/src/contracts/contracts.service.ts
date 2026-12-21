import { Injectable, NotFoundException } from '@nestjs/common';
import { regionalFilter, type AppAbility } from '../auth/ability.factory.js';
import { toIsoDate, type IsoDate } from '../common/domain/dates.js';
import { formatMoney, money } from '../common/domain/money.js';
import { BalanceService } from '../balance/balance.service.js';
import type {
  ContractDetailView,
  ContractEventView,
  ContractSummaryView,
  TimelineView,
} from '../common/http/representations.js';
import type { ContractEvent } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toContractTerms } from './contract-terms.loader.js';
import { buildVersions, versionAt } from './contract-versions.js';
import { resolveAt } from './temporal-resolver.js';

export const contractLinks = (code: string) => ({
  self: { href: `/contracts/${code}` },
  timeline: { href: `/contracts/${code}/timeline` },
  exceptions: { href: `/exceptions?contract=${code}` },
  events: { href: `/contract-events?contract=${code}` },
  ask: { href: `/contracts/${code}/ask`, method: 'POST' },
});

export function presentEvent(event: ContractEvent): ContractEventView {
  return {
    id: event.id,
    type: event.type,
    status: event.status,
    origin: event.origin,
    effectiveFrom: event.effectiveFrom ? toIsoDate(event.effectiveFrom) : null,
    effectiveTo: event.effectiveTo ? toIsoDate(event.effectiveTo) : null,
    amount: event.amount === null ? null : formatMoney(money(event.amount)),
    details: event.details,
    literalExcerpt: event.literalExcerpt,
    reviewedAt: event.reviewedAt?.toISOString() ?? null,
    reviewNote: event.reviewNote,
    createdAt: event.createdAt.toISOString(),
    _links: { self: { href: `/contract-events/${event.id}` } },
  };
}

@Injectable()
export class ContractsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly balance: BalanceService,
  ) {}

  /** Busca o contrato já filtrado pela regional: de outra regional, é 404. */
  async findAccessible(ability: AppAbility, code: string, action: 'read' | 'ask' = 'read') {
    const contract = await this.prisma.contract.findFirst({
      where: { code, ...regionalFilter(ability, action, 'Contract') },
      include: { events: { orderBy: { createdAt: 'asc' } }, lpuPrices: true, documents: true },
    });
    if (!contract) throw new NotFoundException(`Contrato ${code} não encontrado.`);
    return contract;
  }

  async list(ability: AppAbility, page: number, pageSize: number): Promise<{ data: ContractSummaryView[]; total: number }> {
    const where = regionalFilter(ability, 'read', 'Contract');
    const [rows, total] = await Promise.all([
      this.prisma.contract.findMany({
        where,
        orderBy: { code: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { _count: { select: { exceptions: { where: { status: 'OPEN' } } } } },
      }),
      this.prisma.contract.count({ where }),
    ]);
    const data = rows.map((c) => ({
      code: c.code,
      category: c.category,
      regional: c.regional,
      startDate: toIsoDate(c.startDate),
      originalEndDate: toIsoDate(c.originalEndDate),
      initialCeiling: formatMoney(money(c.initialCeiling)),
      openExceptions: c._count.exceptions,
      _links: contractLinks(c.code),
    }));
    return { data, total };
  }

  async detail(ability: AppAbility, code: string, today: IsoDate): Promise<ContractDetailView> {
    const contract = await this.findAccessible(ability, code);
    const terms = toContractTerms(contract, contract.events, contract.lpuPrices);
    const state = resolveAt(terms, today);
    const balance = await this.balance.snapshot(contract.id, today);
    return {
      code: contract.code,
      category: contract.category,
      regional: contract.regional,
      startDate: terms.startDate,
      originalEndDate: terms.originalEndDate,
      currentTermEnd: state.termEnd,
      situationToday: state.situation,
      balance: {
        ceiling: formatMoney(balance.ceiling),
        consumed: formatMoney(balance.consumed),
        available: formatMoney(balance.available),
      },
      pendingReviewEvents: contract.events.filter((e) => e.status === 'PENDING_REVIEW').length,
      documents: contract.documents.map((d) => ({ id: d.id, type: d.type, fileName: d.fileName })),
      _links: contractLinks(contract.code),
    };
  }

  async timeline(ability: AppAbility, code: string, competence: IsoDate): Promise<TimelineView> {
    const contract = await this.findAccessible(ability, code);
    const terms = toContractTerms(contract, contract.events, contract.lpuPrices);
    const versions = buildVersions(terms);
    const current = versionAt(versions, competence);
    const state = resolveAt(terms, competence);

    return {
      contract: { code: contract.code, category: contract.category, regional: contract.regional },
      competence,
      stateAtCompetence: {
        situation: state.situation,
        termStart: state.termStart,
        termEnd: state.termEnd,
        cutoffDate: state.cutoffDate,
        ceiling: formatMoney(state.ceiling),
        governingEventIds: state.governingEventIds,
      },
      versions: versions.map((v) => ({ ...v, current: v === current })),
      // Todos os eventos, inclusive pendentes e rejeitados: só os aprovados afetam o cálculo.
      events: contract.events.map((e) => ({ ...presentEvent(e), affectsCalculation: e.status === 'APPROVED' })),
      _links: {
        self: { href: `/contracts/${contract.code}/timeline?competencia=${competence}` },
        contract: { href: `/contracts/${contract.code}` },
      },
    };
  }
}
