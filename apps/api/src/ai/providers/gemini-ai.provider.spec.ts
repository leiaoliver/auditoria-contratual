import { z } from 'zod';
import { isProviderFailure } from '../ai-gateway.js';
import { AiProviderError } from '../ai-provider.js';
import { extractionSchema } from '../prompts/p1-extraction.js';
import { toProviderError } from './gemini-ai.provider.js';

/** Erro no formato do GenkitError: status gRPC como texto. */
const genkitError = (status: string, message = status) => Object.assign(new Error(message), { status });

describe('toProviderError', () => {
  it.each([
    ['RESOURCE_EXHAUSTED', 429, true],
    ['UNAVAILABLE', 503, true],
    ['DEADLINE_EXCEEDED', 504, true],
    ['NOT_FOUND', 404, false],
    ['INVALID_ARGUMENT', 400, false],
    ['PERMISSION_DENIED', 403, false],
  ])('status %s do Genkit vira HTTP %i (transitório: %s)', (status, http, transient) => {
    const error = toProviderError(genkitError(status));
    expect(error).toBeInstanceOf(AiProviderError);
    expect((error as AiProviderError).status).toBe(http);
    expect(isProviderFailure(error)).toBe(transient);
  });

  it('falha de rede é transitória', () => {
    const error = toProviderError(new TypeError('fetch failed'));
    expect(isProviderFailure(error)).toBe(true);
  });

  it('erro local (schema, configuração) sobe como está e não aciona retry nem breaker', () => {
    const local = new Error('no schema with key or ref "https://json-schema.org/draft/2020-12/schema"');
    const error = toProviderError(local);
    expect(error).toBe(local);
    expect(isProviderFailure(error)).toBe(false);
  });
});

describe('schema de saída da extração', () => {
  it('é gerado em draft-07, sem o dialeto 2020-12 que o Genkit rejeita', () => {
    const schema = z.toJSONSchema(extractionSchema, { target: 'draft-7' }) as Record<string, unknown>;
    expect(JSON.stringify(schema)).not.toContain('2020-12');
  });
});
