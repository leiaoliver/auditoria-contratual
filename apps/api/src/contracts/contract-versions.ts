import { addDays, type IsoDate } from '../common/domain/dates.js';
import { formatMoney } from '../common/domain/money.js';
import { resolveAt, resolvePrice, type ContractSituation, type ContractTerms } from './temporal-resolver.js';

export interface ContractVersion {
  from: IsoDate;
  /** null: a versão segue em aberto. */
  to: IsoDate | null;
  situation: ContractSituation;
  termEnd: IsoDate;
  cutoffDate: IsoDate | null;
  ceiling: string;
  prices: Array<{ itemCode: string; unitPrice: string; amendmentNumber: number | null }>;
  governingEventIds: string[];
}

/**
 * Divide a vida do contrato em versões: períodos em que vigência, situação,
 * teto e preços não mudam. Só eventos aprovados criam versões. A linha do
 * tempo do cockpit destaca a versão que contém a competência.
 */
export function buildVersions(terms: ContractTerms): ContractVersion[] {
  const approved = terms.events.filter((e) => e.status === 'APPROVED');
  const breakpoints = new Set<IsoDate>([terms.startDate, addDays(terms.originalEndDate, 1)]);
  for (const event of approved) {
    if (event.effectiveFrom) breakpoints.add(event.effectiveFrom);
    if (event.effectiveTo) breakpoints.add(addDays(event.effectiveTo, 1));
    if (event.type === 'ENCERRAMENTO' && event.effectiveFrom) breakpoints.add(addDays(event.effectiveFrom, 1));
  }
  for (const entry of terms.lpu) {
    breakpoints.add(entry.validFrom);
    if (entry.validTo) breakpoints.add(addDays(entry.validTo, 1));
  }

  const items = [...new Set(terms.lpu.map((e) => e.itemCode))].sort();
  const starts = [...breakpoints].filter((d) => d >= terms.startDate).sort();
  const versions: ContractVersion[] = [];

  for (const [index, from] of starts.entries()) {
    const state = resolveAt(terms, from);
    const prices = items.map((itemCode) => {
      const price = resolvePrice(terms, itemCode, from);
      return { itemCode, unitPrice: price ? price.unitPrice.toFixed(4) : '-', amendmentNumber: price?.amendmentNumber ?? null };
    });
    const version: ContractVersion = {
      from,
      to: index + 1 < starts.length ? addDays(starts[index + 1], -1) : null,
      situation: state.situation,
      termEnd: state.termEnd,
      cutoffDate: state.cutoffDate,
      ceiling: formatMoney(state.ceiling),
      prices,
      governingEventIds: state.governingEventIds,
    };

    const previous = versions.at(-1);
    const same =
      previous &&
      previous.situation === version.situation &&
      previous.ceiling === version.ceiling &&
      previous.termEnd === version.termEnd &&
      JSON.stringify(previous.prices) === JSON.stringify(version.prices);
    if (same) previous.to = version.to;
    else versions.push(version);
  }
  return versions;
}

export function versionAt(versions: ContractVersion[], date: IsoDate): ContractVersion | null {
  return versions.find((v) => v.from <= date && (v.to === null || date <= v.to)) ?? null;
}
