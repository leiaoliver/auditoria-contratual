import { missingDates, toEventDates } from './extraction.mapper.js';
import { validateExtraction } from './extraction.validator.js';
import type { ExtractionOutput } from './prompts/p1-extraction.js';

type ExtractedEvent = ExtractionOutput['eventos'][number];

const event = (overrides: Partial<ExtractedEvent>): ExtractedEvent => ({
  tipo: 'ENCERRAMENTO',
  data_inicio: null,
  data_fim: null,
  valor_aditivo: null,
  itens_lpu: [],
  trecho_literal: 'data de corte em 30/09/2025',
  ...overrides,
});

describe('toEventDates', () => {
  it('encerramento: a data de corte (data_fim no prompt) é quando o evento passa a valer', () => {
    expect(toEventDates(event({ tipo: 'ENCERRAMENTO', data_fim: '2025-09-30' }))).toEqual({
      effectiveFrom: '2025-09-30',
      effectiveTo: null,
    });
  });

  it('prorrogação: data_fim é o novo término', () => {
    expect(toEventDates(event({ tipo: 'PRORROGACAO', data_fim: '2026-06-30' }))).toEqual({
      effectiveFrom: null,
      effectiveTo: '2026-06-30',
    });
  });

  it('suspensão: período inclusivo de data_inicio a data_fim', () => {
    expect(toEventDates(event({ tipo: 'SUSPENSAO', data_inicio: '2025-05-01', data_fim: '2025-05-31' }))).toEqual({
      effectiveFrom: '2025-05-01',
      effectiveTo: '2025-05-31',
    });
  });
});

describe('datas obrigatórias por tipo', () => {
  it('encerramento sem data de corte não teria efeito no cálculo', () => {
    expect(missingDates(event({ tipo: 'ENCERRAMENTO', data_inicio: '2025-09-30' }))).toEqual(['data_fim']);
  });

  it('a extração com evento incompleto é inválida, para o revisor não aprovar algo inerte', () => {
    const output = { eventos: [event({ tipo: 'ENCERRAMENTO', data_inicio: '2025-09-30' })], alertas: [] };
    const result = validateExtraction(output, 'Encerramento com data de corte em 30/09/2025.');
    expect(result).toEqual({ valid: false, error: expect.stringContaining('ENCERRAMENTO (data_fim)') });
  });

  it('aditivo de valor não exige data', () => {
    expect(missingDates(event({ tipo: 'ADITIVO_VALOR', valor_aditivo: '2000.00' }))).toEqual([]);
  });
});
