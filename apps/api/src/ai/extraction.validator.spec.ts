import { validateExtraction } from './extraction.validator.js';

const document =
  'TERMO DE SUSPENSÃO Nº 1. CLÁUSULA ÚNICA: Fica suspensa a execução do contrato no período de 01/05/2025 a 31/05/2025, por interdição do local.';

const event = (trecho: string) => ({
  tipo: 'SUSPENSAO',
  data_inicio: '2025-05-01',
  data_fim: '2025-05-31',
  valor_aditivo: null,
  itens_lpu: [],
  trecho_literal: trecho,
});

describe('validateExtraction', () => {
  it('aceita saída no schema com trecho presente no documento', () => {
    const result = validateExtraction(
      { eventos: [event('Fica suspensa a execução do contrato no período de 01/05/2025 a 31/05/2025, por interdição do local.')], alertas: [] },
      document,
    );
    expect(result.valid).toBe(true);
  });

  it('JSON fora do schema é inválido, com o campo que falhou', () => {
    const result = validateExtraction({ eventos: [{ tipo: 'MULTA' }] }, document);
    expect(result).toEqual({ valid: false, error: expect.stringContaining('eventos.0.tipo') });
  });

  it('resposta que não é JSON (texto livre) é inválida', () => {
    expect(validateExtraction('desculpe, não consegui', document).valid).toBe(false);
  });

  it('trecho literal que não existe no documento é inválido (possível alucinação)', () => {
    const result = validateExtraction({ eventos: [event('Fica suspenso por 90 dias.')], alertas: [] }, document);
    expect(result).toEqual({ valid: false, error: expect.stringContaining('Trecho literal ausente') });
  });

  it('ignora diferenças de espaço e quebra de linha ao conferir o trecho', () => {
    const result = validateExtraction(
      { eventos: [event('Fica suspensa a execução do contrato\n no período de 01/05/2025 a 31/05/2025, por interdição do local.')], alertas: [] },
      document,
    );
    expect(result.valid).toBe(true);
  });
});
