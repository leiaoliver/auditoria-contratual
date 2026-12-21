import { Injectable } from '@nestjs/common';
import { toIsoDate } from '../common/domain/dates.js';
import { money } from '../common/domain/money.js';
import type { Contract, ContractEvent, LpuPrice } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ContractTerms, LpuEntry, TimelineEvent } from './temporal-resolver.js';

/** Converte os registros do banco nos tipos puros usados pelo resolvedor. */
export function toTimelineEvent(event: ContractEvent): TimelineEvent {
  return {
    id: event.id,
    type: event.type,
    status: event.status,
    effectiveFrom: event.effectiveFrom ? toIsoDate(event.effectiveFrom) : null,
    effectiveTo: event.effectiveTo ? toIsoDate(event.effectiveTo) : null,
    amount: event.amount === null ? null : money(event.amount),
    recordedAt: event.createdAt.toISOString(),
  };
}

export function toLpuEntry(price: LpuPrice): LpuEntry {
  return {
    id: price.id,
    sourceSeqId: price.sourceSeqId,
    itemCode: price.itemCode,
    unitPrice: money(price.unitPrice),
    validFrom: toIsoDate(price.validFrom),
    validTo: price.validTo ? toIsoDate(price.validTo) : null,
    amendmentNumber: price.amendmentNumber,
  };
}

export function toContractTerms(
  contract: Contract,
  events: ContractEvent[],
  lpu: LpuPrice[],
): ContractTerms {
  return {
    startDate: toIsoDate(contract.startDate),
    originalEndDate: toIsoDate(contract.originalEndDate),
    initialCeiling: money(contract.initialCeiling),
    events: events.map(toTimelineEvent),
    lpu: lpu.map(toLpuEntry),
  };
}

@Injectable()
export class ContractTermsLoader {
  constructor(private readonly prisma: PrismaService) {}

  async load(contractId: string) {
    const contract = await this.prisma.contract.findUniqueOrThrow({
      where: { id: contractId },
      include: { events: { orderBy: { createdAt: 'asc' } }, lpuPrices: true },
    });
    return { contract, terms: toContractTerms(contract, contract.events, contract.lpuPrices) };
  }
}
