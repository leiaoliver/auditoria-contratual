import { ConfigService } from '@nestjs/config';
import { CircuitOpenError, ResilienceModule, ResilienceTimeoutError } from '@nestjs/resilience';
import { Test } from '@nestjs/testing';
import { AiGateway } from './ai-gateway.js';
import { AI_PROVIDER, AiProviderError, type AiProvider, type ExtractionResult } from './ai-provider.js';

class FakeProvider implements AiProvider {
  readonly model = 'fake';
  calls = 0;
  constructor(private readonly behavior: (call: number) => Promise<ExtractionResult>) {}
  generateStructured(): Promise<ExtractionResult> {
    this.calls += 1;
    return this.behavior(this.calls);
  }
  async *streamText(): AsyncIterable<string> {
    this.calls += 1;
    await this.behavior(this.calls);
    yield 'a';
    yield 'b';
  }
}

const ok: ExtractionResult = { output: { eventos: [], alertas: [] }, inputTokens: 1, outputTokens: 1 };
const prompt = { system: 's', user: 'u' };

async function gatewayFor(provider: FakeProvider): Promise<AiGateway> {
  const moduleRef = await Test.createTestingModule({
    imports: [ResilienceModule.forRoot()],
    providers: [
      AiGateway,
      { provide: AI_PROVIDER, useValue: provider },
      { provide: ConfigService, useValue: { get: () => 100 } },
    ],
  }).compile();
  return moduleRef.get(AiGateway);
}

describe('AiGateway', () => {
  it('429 é transitório: tenta de novo e conclui', async () => {
    const provider = new FakeProvider(async (call) => {
      if (call < 3) throw new AiProviderError('Too Many Requests', 429);
      return ok;
    });
    const gateway = await gatewayFor(provider);

    await expect(gateway.generateStructured(prompt, {})).resolves.toEqual(ok);
    expect(provider.calls).toBe(3);
  });

  it('erro do pedido (400) não é repetido', async () => {
    const provider = new FakeProvider(async () => {
      throw new AiProviderError('Bad Request', 400);
    });
    const gateway = await gatewayFor(provider);

    await expect(gateway.generateStructured(prompt, {})).rejects.toThrow('Bad Request');
    expect(provider.calls).toBe(1);
  });

  it('timeout em todas as tentativas termina em ResilienceTimeoutError', async () => {
    const provider = new FakeProvider(() => new Promise<ExtractionResult>(() => undefined));
    const gateway = await gatewayFor(provider);

    await expect(gateway.generateStructured(prompt, {})).rejects.toBeInstanceOf(ResilienceTimeoutError);
    expect(provider.calls).toBe(3);
  });

  it('com o provedor fora do ar, o circuito abre e passa a falhar sem chamar o provedor', async () => {
    const provider = new FakeProvider(async () => {
      throw new AiProviderError('Service Unavailable', 503);
    });
    const gateway = await gatewayFor(provider);

    let opened: unknown;
    for (let i = 0; i < 5 && !opened; i += 1) {
      await gateway.generateStructured(prompt, {}).catch((error: unknown) => {
        if (error instanceof CircuitOpenError) opened = error;
      });
    }
    expect(opened).toBeInstanceOf(CircuitOpenError);

    const callsWhenOpen = provider.calls;
    await expect(gateway.generateStructured(prompt, {})).rejects.toBeInstanceOf(CircuitOpenError);
    expect(provider.calls).toBe(callsWhenOpen);
  });

  it('streaming entrega os trechos em ordem', async () => {
    const gateway = await gatewayFor(new FakeProvider(async () => ok));
    const chunks: string[] = [];
    for await (const chunk of gateway.streamText(prompt)) chunks.push(chunk);
    expect(chunks).toEqual(['a', 'b']);
  });
});
