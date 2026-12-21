import type { ExtractionOutput } from './prompts/p1-extraction.js';

type ExtractedEvent = ExtractionOutput['eventos'][number];

/**
 * Datas que o P1 exige para cada tipo. Sem elas o evento, mesmo aprovado, não
 * teria efeito no cálculo: melhor marcar a extração como inválida do que deixar
 * o revisor aprovar algo inerte.
 */
const REQUIRED_DATES: Record<ExtractedEvent['tipo'], Array<'data_inicio' | 'data_fim'>> = {
  ADITIVO_LPU: ['data_inicio'],
  ADITIVO_VALOR: [],
  PRORROGACAO: ['data_fim'],
  SUSPENSAO: ['data_inicio'],
  ENCERRAMENTO: ['data_fim'],
};

export function missingDates(event: ExtractedEvent): string[] {
  return REQUIRED_DATES[event.tipo].filter((field) => event[field] === null);
}

/**
 * Tradução da saída do P1 para o modelo de domínio, tipo a tipo. O prompt usa
 * a linguagem do documento (a data de corte é a data final do contrato); o
 * resolvedor guarda a data em que cada evento passa a valer.
 */
export function toEventDates(event: ExtractedEvent): { effectiveFrom: string | null; effectiveTo: string | null } {
  switch (event.tipo) {
    case 'ENCERRAMENTO':
      // Data de corte: último dia em que a execução é válida.
      return { effectiveFrom: event.data_fim, effectiveTo: null };
    case 'PRORROGACAO':
      return { effectiveFrom: null, effectiveTo: event.data_fim };
    case 'SUSPENSAO':
      return { effectiveFrom: event.data_inicio, effectiveTo: event.data_fim };
    case 'ADITIVO_LPU':
    case 'ADITIVO_VALOR':
      return { effectiveFrom: event.data_inicio, effectiveTo: null };
  }
}
