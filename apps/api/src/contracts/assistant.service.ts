import { Injectable } from '@nestjs/common';
import { AiGateway } from '../ai/ai-gateway.js';
import { P3_SYSTEM, dropUnknownCitations, p3User } from '../ai/prompts/p3-ask.js';
import type { AppAbility } from '../auth/ability.factory.js';
import { BalanceService } from '../balance/balance.service.js';
import { toIsoDate, type IsoDate } from '../common/domain/dates.js';
import { formatMoney } from '../common/domain/money.js';
import { toContractTerms } from './contract-terms.loader.js';
import { ContractsService } from './contracts.service.js';
import { resolveAt } from './temporal-resolver.js';

const describeEvent = (e: { type: string; effectiveFrom: Date | null; effectiveTo: Date | null }) =>
  [
    e.type,
    e.effectiveFrom ? `desde ${toIsoDate(e.effectiveFrom)}` : null,
    e.effectiveTo ? `até ${toIsoDate(e.effectiveTo)}` : null,
  ]
    .filter(Boolean)
    .join(' ');

/**
 * Q&A grounded: o contexto é montado depois da checagem de permissão, com o
 * estado calculado pelo sistema e as cláusulas dos eventos. A IA só repete
 * números; citações a eventos que não foram enviados são descartadas.
 */
@Injectable()
export class AssistantService {
  constructor(
    private readonly contracts: ContractsService,
    private readonly balance: BalanceService,
    private readonly ai: AiGateway,
  ) {}

  async prepare(ability: AppAbility, code: string, question: string, competence: IsoDate) {
    const contract = await this.contracts.findAccessible(ability, code, 'ask');
    const terms = toContractTerms(contract, contract.events, contract.lpuPrices);
    const state = resolveAt(terms, competence);
    const balance = await this.balance.snapshot(contract.id, competence);

    const events = contract.events.filter((e) => e.status !== 'REJECTED');
    const knownIds = new Set(events.map((e) => e.id));
    const clauses = events
      .map((e) => `[evento:${e.id}] (${e.status}) ${e.literalExcerpt ?? describeEvent(e)}`)
      .join('\n');
    const stateJson = JSON.stringify({
      contrato: contract.code,
      competencia: competence,
      situacao: state.situation,
      inicio_vigencia: state.termStart,
      fim_vigencia: state.termEnd,
      data_corte: state.cutoffDate,
      teto: formatMoney(state.ceiling),
      consumido: formatMoney(balance.consumed),
      saldo_disponivel: formatMoney(balance.available),
      eventos_que_definem_o_estado: state.governingEventIds,
    });

    return { prompt: { system: P3_SYSTEM, user: p3User(stateJson, clauses, question) }, knownIds };
  }

  /** Repassa o texto filtrando citações, sem quebrar uma citação dividida entre trechos. */
  async *answer(prompt: { system: string; user: string }, knownIds: ReadonlySet<string>, signal?: AbortSignal) {
    let pending = '';
    for await (const chunk of this.ai.streamText(prompt, signal)) {
      pending += chunk;
      const open = pending.lastIndexOf('[');
      const safeUntil = open !== -1 && !pending.includes(']', open) ? open : pending.length;
      const ready = pending.slice(0, safeUntil);
      pending = pending.slice(safeUntil);
      if (ready) yield dropUnknownCitations(ready, knownIds);
    }
    if (pending) yield dropUnknownCitations(pending, knownIds);
  }
}
