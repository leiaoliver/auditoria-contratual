import { Decimal } from 'decimal.js';
import { isBetween, type IsoDate } from '../common/domain/dates.js';
import { money } from '../common/domain/money.js';

/**
 * Resolução do estado vigente do contrato numa data de competência.
 * Função pura: não acessa banco nem relógio, então é testável dia a dia.
 */

export type EventType =
  | 'ADITIVO_LPU'
  | 'ADITIVO_VALOR'
  | 'PRORROGACAO'
  | 'SUSPENSAO'
  | 'ENCERRAMENTO';

export interface TimelineEvent {
  id: string;
  type: EventType;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  effectiveFrom: IsoDate | null;
  effectiveTo: IsoDate | null;
  amount: Decimal | null;
  /** Ordem de registro: desempata eventos do mesmo tipo (o mais recente vale). */
  recordedAt: string;
}

export interface LpuEntry {
  id: string;
  sourceSeqId: bigint;
  itemCode: string;
  unitPrice: Decimal;
  validFrom: IsoDate;
  validTo: IsoDate | null;
  amendmentNumber: number | null;
}

export interface ContractTerms {
  startDate: IsoDate;
  originalEndDate: IsoDate;
  initialCeiling: Decimal;
  events: TimelineEvent[];
  lpu: LpuEntry[];
}

export type ContractSituation =
  | 'NOT_STARTED'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'TERMINATED'
  | 'EXPIRED';

export interface ResolvedState {
  date: IsoDate;
  situation: ContractSituation;
  termStart: IsoDate;
  termEnd: IsoDate;
  /** Data de corte do encerramento antecipado, se houver. */
  cutoffDate: IsoDate | null;
  ceiling: Decimal;
  /** Eventos aprovados que definem o estado nessa data (base da memória de cálculo). */
  governingEventIds: string[];
}

export interface ResolvedPrice {
  unitPrice: Decimal;
  lpuId: string;
  sourceSeqId: bigint;
  amendmentNumber: number | null;
  validFrom: IsoDate;
}

function approved(events: TimelineEvent[], type: EventType): TimelineEvent[] {
  return events
    .filter((event) => event.status === 'APPROVED' && event.type === type)
    .sort((a, b) => (a.recordedAt < b.recordedAt ? -1 : a.recordedAt > b.recordedAt ? 1 : a.id < b.id ? -1 : 1));
}

export function resolveAt(terms: ContractTerms, date: IsoDate): ResolvedState {
  const governing: string[] = [];

  // Prorrogação: vale a mais recente aprovada (a origem sobrescreve o prazo).
  const extensions = approved(terms.events, 'PRORROGACAO').filter((e) => e.effectiveTo !== null);
  const lastExtension = extensions.at(-1);
  const termEnd = lastExtension?.effectiveTo ?? terms.originalEndDate;
  if (lastExtension && date <= termEnd && date > terms.originalEndDate) {
    governing.push(lastExtension.id);
  }

  // Teto: inicial + aditivos de valor aprovados já em vigor (prorrogação não altera o teto).
  let ceiling = money(terms.initialCeiling);
  for (const addendum of approved(terms.events, 'ADITIVO_VALOR')) {
    if (addendum.amount && (addendum.effectiveFrom === null || addendum.effectiveFrom <= date)) {
      ceiling = ceiling.plus(addendum.amount);
      governing.push(addendum.id);
    }
  }

  const termination = approved(terms.events, 'ENCERRAMENTO')
    .filter((e) => e.effectiveFrom !== null)
    .at(-1);
  const cutoffDate = termination?.effectiveFrom ?? null;

  const suspension = approved(terms.events, 'SUSPENSAO').find(
    (e) => e.effectiveFrom !== null && isBetween(date, e.effectiveFrom, e.effectiveTo),
  );

  let situation: ContractSituation;
  if (date < terms.startDate) {
    situation = 'NOT_STARTED';
  } else if (cutoffDate !== null && date > cutoffDate) {
    situation = 'TERMINATED';
    governing.push(termination!.id);
  } else if (date > termEnd) {
    situation = 'EXPIRED';
  } else if (suspension) {
    situation = 'SUSPENDED';
    governing.push(suspension.id);
  } else {
    situation = 'ACTIVE';
  }

  return {
    date,
    situation,
    termStart: terms.startDate,
    termEnd,
    cutoffDate,
    ceiling,
    governingEventIds: governing,
  };
}

/**
 * Preço do item na data. Quando mais de um preço vale na data (fim NULL ou
 * aditivo retroativo), vence o de maior nr_aditivo_origem; em empate, o de
 * início mais recente; depois, o de maior id_seq.
 */
export function resolvePrice(terms: ContractTerms, itemCode: string, date: IsoDate): ResolvedPrice | null {
  const candidates = terms.lpu.filter(
    (entry) => entry.itemCode === itemCode && isBetween(date, entry.validFrom, entry.validTo),
  );
  if (candidates.length === 0) return null;

  const [winner] = candidates.sort(
    (a, b) =>
      (b.amendmentNumber ?? -1) - (a.amendmentNumber ?? -1) ||
      (a.validFrom < b.validFrom ? 1 : a.validFrom > b.validFrom ? -1 : 0) ||
      (a.sourceSeqId < b.sourceSeqId ? 1 : a.sourceSeqId > b.sourceSeqId ? -1 : 0),
  );
  return {
    unitPrice: money(winner.unitPrice),
    lpuId: winner.id,
    sourceSeqId: winner.sourceSeqId,
    amendmentNumber: winner.amendmentNumber,
    validFrom: winner.validFrom,
  };
}
