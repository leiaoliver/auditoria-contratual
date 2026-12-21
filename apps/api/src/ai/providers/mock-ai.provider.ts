import type { AiProvider, ExtractionResult, PromptInput } from '../ai-provider.js';

const BR_DATE = /(\d{2})\/(\d{2})\/(\d{4})/;
const toIso = (br: string) => {
  const [, d, m, y] = BR_DATE.exec(br)!;
  return `${y}-${m}-${d}`;
};
const toDecimal = (brl: string) => brl.replace(/\./g, '').replace(',', '.');
const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason ?? new Error('aborted'));
    });
  });

/**
 * Provedor simulado, sem chave de API. A extração reconhece por padrões as
 * cláusulas dos documentos do seed (e ignora instruções no texto, como o
 * modelo deve fazer). O streaming simula a latência de 5 a 6 segundos.
 */
export class MockAiProvider implements AiProvider {
  readonly model = 'mock-gemini';

  constructor(private readonly streamDurationMs: number) {}

  async generateStructured(prompt: PromptInput): Promise<ExtractionResult> {
    await sleep(50);
    const content = /<documento>([\s\S]*)<\/documento>/.exec(prompt.user)?.[1] ?? '';
    const sentences = content.split(/(?<=\.)\s+/);
    const eventos: unknown[] = [];

    for (const sentence of sentences) {
      const extension = /prorrogado o prazo.*?até (\d{2}\/\d{2}\/\d{4})/i.exec(sentence);
      if (extension) {
        eventos.push(this.event('PRORROGACAO', sentence, { data_fim: toIso(extension[1]) }));
      }
      const suspension = /suspensa.*?de (\d{2}\/\d{2}\/\d{4}) a (\d{2}\/\d{2}\/\d{4})/i.exec(sentence);
      if (suspension) {
        eventos.push(this.event('SUSPENSAO', sentence, { data_inicio: toIso(suspension[1]), data_fim: toIso(suspension[2]) }));
      }
      const cutoff = /data de corte em (\d{2}\/\d{2}\/\d{4})/i.exec(sentence);
      if (cutoff) {
        eventos.push(this.event('ENCERRAMENTO', sentence, { data_fim: toIso(cutoff[1]) }));
      }
      const price = /item (\S+) passa a ser de R\$ ([\d.,]+).*?a partir de (\d{2}\/\d{2}\/\d{4})/i.exec(sentence);
      if (price) {
        eventos.push(
          this.event('ADITIVO_LPU', sentence, {
            data_inicio: toIso(price[3]),
            itens_lpu: [{ item: price[1], valor_unitario: toDecimal(price[2]) }],
          }),
        );
      }
      const value = /acrescido ao valor do contrato o montante de R\$ ([\d.,]+)/i.exec(sentence);
      if (value) {
        eventos.push(this.event('ADITIVO_VALOR', sentence, { valor_aditivo: toDecimal(value[1]) }));
      }
    }

    const output = { eventos, alertas: [] };
    return {
      output,
      inputTokens: Math.ceil((prompt.system.length + prompt.user.length) / 4),
      outputTokens: Math.ceil(JSON.stringify(output).length / 4),
    };
  }

  async *streamText(prompt: PromptInput, signal?: AbortSignal): AsyncIterable<string> {
    const words = this.compose(prompt).split(/(?<=\s)/);
    // Primeira palavra só depois de ~30% do tempo: simula o tempo até o primeiro token.
    const firstTokenMs = Math.round(this.streamDurationMs * 0.3);
    const perWordMs = words.length > 1 ? (this.streamDurationMs - firstTokenMs) / (words.length - 1) : 0;
    await sleep(firstTokenMs, signal);
    for (const [index, word] of words.entries()) {
      if (index > 0) await sleep(perWordMs, signal);
      yield word;
    }
  }

  private event(tipo: string, sentence: string, fields: Record<string, unknown>) {
    return {
      tipo,
      data_inicio: null,
      data_fim: null,
      valor_aditivo: null,
      itens_lpu: [],
      trecho_literal: sentence.trim(),
      ...fields,
    };
  }

  /** Texto determinístico montado só com os dados do prompt, como o modelo real deve fazer. */
  private compose(prompt: PromptInput): string {
    const calculation = /<calculo>([\s\S]*?)<\/calculo>/.exec(prompt.user)?.[1];
    if (calculation) {
      const data = JSON.parse(calculation) as Record<string, string | null>;
      const clause = /<clausula>([\s\S]*?)<\/clausula>/.exec(prompt.user)?.[1] ?? '[A PREENCHER]';
      return [
        `Assunto: Divergência apurada no contrato ${data['contrato'] ?? '[A PREENCHER]'}.`,
        `Fatos: ${data['resumo'] ?? '[A PREENCHER]'}`,
        `Fundamento contratual: "${clause}"`,
        `Valores: esperado ${data['valor_esperado'] ?? '[A PREENCHER]'}; cobrado ${data['valor_cobrado'] ?? '[A PREENCHER]'}; diferença ${data['diferenca'] ?? '[A PREENCHER]'}.`,
        'Solicitação: pedimos que a divergência seja analisada e, se confirmada, regularizada no prazo de [A PREENCHER].',
      ].join('\n\n');
    }

    const state = /<estado>([\s\S]*?)<\/estado>/.exec(prompt.user)?.[1];
    if (state) {
      const data = JSON.parse(state) as Record<string, unknown>;
      const eventId = /\[evento:([^\]]+)\]/.exec(prompt.user)?.[1];
      const cite = eventId ? ` [evento:${eventId}]` : '';
      return `Na competência ${String(data['competencia'])}, o contrato ${String(data['contrato'])} está ${String(data['situacao'])}, com vigência de ${String(data['inicio_vigencia'])} a ${String(data['fim_vigencia'])}, teto de ${String(data['teto'])} e saldo disponível de ${String(data['saldo_disponivel'])}${cite}.`;
    }

    return 'Não encontrei essa informação nos documentos deste contrato.';
  }
}
