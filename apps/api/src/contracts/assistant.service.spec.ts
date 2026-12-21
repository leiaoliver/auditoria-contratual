import type { AiGateway } from '../ai/ai-gateway.js';
import type { BalanceService } from '../balance/balance.service.js';
import { AssistantService } from './assistant.service.js';
import type { ContractsService } from './contracts.service.js';

function assistantStreaming(chunks: string[]) {
  const ai = {
    async *streamText() {
      for (const chunk of chunks) yield chunk;
    },
  } as unknown as AiGateway;
  return new AssistantService({} as ContractsService, {} as BalanceService, ai);
}

async function collect(source: AsyncIterable<string>) {
  let text = '';
  for await (const chunk of source) text += chunk;
  return text;
}

const prompt = { system: '', user: '' };

describe('AssistantService.answer', () => {
  it('mantém citações conhecidas e remove as inventadas', async () => {
    const assistant = assistantStreaming(['Vigente até 30/06 [evento:a1]', ' e suspenso [evento:zz].']);
    expect(await collect(assistant.answer(prompt, new Set(['a1'])))).toBe('Vigente até 30/06 [evento:a1] e suspenso .');
  });

  it('remove a citação inventada mesmo quando ela chega partida entre trechos', async () => {
    const assistant = assistantStreaming(['Conforme [even', 'to:fal', 'so] e [evento:', 'a1].']);
    expect(await collect(assistant.answer(prompt, new Set(['a1'])))).toBe('Conforme  e [evento:a1].');
  });

  it('não engole texto que tem colchete aberto no fim do stream', async () => {
    const assistant = assistantStreaming(['Saldo de R$ 10,00 [nota']);
    expect(await collect(assistant.answer(prompt, new Set()))).toBe('Saldo de R$ 10,00 [nota');
  });
});
