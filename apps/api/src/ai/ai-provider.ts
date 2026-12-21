/** Porta de saída para o modelo de IA. A escolha da implementação vem de AI_PROVIDER. */

export interface PromptInput {
  system: string;
  user: string;
}

export interface ExtractionResult {
  /** Saída bruta do modelo: ainda não validada. */
  output: unknown;
  inputTokens: number | null;
  outputTokens: number | null;
}

export interface AiProvider {
  readonly model: string;
  generateStructured(prompt: PromptInput, jsonSchema: Record<string, unknown>): Promise<ExtractionResult>;
  streamText(prompt: PromptInput, signal?: AbortSignal): AsyncIterable<string>;
}

export const AI_PROVIDER = Symbol('AI_PROVIDER');

/** Falha do provedor com o status HTTP, quando houver (usado para decidir o retry). */
export class AiProviderError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'AiProviderError';
  }
}

/** Só vale tentar de novo em falhas transitórias: limite de taxa, erro do servidor ou rede. */
export function isTransient(error: unknown): boolean {
  if (error instanceof AiProviderError) {
    return error.status === null || error.status === 429 || error.status >= 500;
  }
  const status = (error as { status?: unknown; code?: unknown })?.status;
  if (typeof status === 'number') return status === 429 || status >= 500;
  return error instanceof Error && /ECONNRESET|ETIMEDOUT|ENOTFOUND|fetch failed|socket/i.test(error.message);
}
