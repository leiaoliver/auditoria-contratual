import { googleAI, vertexAI } from '@genkit-ai/google-genai';
import { genkit, type Genkit } from 'genkit';
import { AiProviderError, type AiProvider, type ExtractionResult, type PromptInput } from '../ai-provider.js';

export interface GeminiOptions {
  model: string;
  projectId?: string;
  location: string;
  apiKey?: string;
}

/** Status do Genkit (nomes do gRPC) no código HTTP equivalente. */
const GRPC_TO_HTTP: Record<string, number> = {
  INVALID_ARGUMENT: 400,
  FAILED_PRECONDITION: 400,
  OUT_OF_RANGE: 400,
  UNAUTHENTICATED: 401,
  PERMISSION_DENIED: 403,
  NOT_FOUND: 404,
  ALREADY_EXISTS: 409,
  ABORTED: 409,
  RESOURCE_EXHAUSTED: 429,
  CANCELLED: 499,
  INTERNAL: 500,
  UNKNOWN: 500,
  DATA_LOSS: 500,
  UNIMPLEMENTED: 501,
  UNAVAILABLE: 503,
  DEADLINE_EXCEEDED: 504,
};

const NETWORK_ERROR = /ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|fetch failed|socket hang up/i;

/**
 * Classifica o erro para a política de resiliência. Só vira AiProviderError o
 * que veio do provedor (com status) ou da rede (status null, transitório). Um
 * erro local, como schema inválido ou configuração errada, sobe como está:
 * repetir não resolve e ele não pode abrir o circuit breaker.
 */
export function toProviderError(error: unknown): unknown {
  const { status, code } = (error ?? {}) as { status?: unknown; code?: unknown };
  const message = error instanceof Error ? error.message : String(error);
  const http =
    typeof status === 'number'
      ? status
      : typeof status === 'string' && status in GRPC_TO_HTTP
        ? GRPC_TO_HTTP[status]
        : typeof code === 'number' && code >= 400
          ? code
          : undefined;
  if (http !== undefined) return new AiProviderError(message, http);
  if (NETWORK_ERROR.test(message)) return new AiProviderError(message, null);
  return error;
}

/**
 * Gemini pelo Genkit. Com GOOGLE_CLOUD_PROJECT usa o Vertex AI (credenciais do
 * ambiente GCP); sem ele, a Gemini API com GEMINI_API_KEY.
 */
export class GeminiAiProvider implements AiProvider {
  readonly model: string;
  private readonly ai: Genkit;
  private readonly modelRef;

  constructor(options: GeminiOptions) {
    this.model = options.model;
    if (options.projectId) {
      this.ai = genkit({ plugins: [vertexAI({ projectId: options.projectId, location: options.location })] });
      this.modelRef = vertexAI.model(options.model);
    } else if (options.apiKey) {
      this.ai = genkit({ plugins: [googleAI({ apiKey: options.apiKey })] });
      this.modelRef = googleAI.model(options.model);
    } else {
      throw new Error('AI_PROVIDER=gemini exige GOOGLE_CLOUD_PROJECT (Vertex AI) ou GEMINI_API_KEY.');
    }
  }

  async generateStructured(prompt: PromptInput, jsonSchema: Record<string, unknown>): Promise<ExtractionResult> {
    try {
      const response = await this.ai.generate({
        model: this.modelRef,
        system: prompt.system,
        prompt: prompt.user,
        output: { format: 'json', jsonSchema },
        config: { temperature: 0 },
      });
      return {
        output: response.output,
        inputTokens: response.usage?.inputTokens ?? null,
        outputTokens: response.usage?.outputTokens ?? null,
      };
    } catch (error) {
      throw toProviderError(error);
    }
  }

  async *streamText(prompt: PromptInput, signal?: AbortSignal): AsyncIterable<string> {
    try {
      const { stream } = this.ai.generateStream({
        model: this.modelRef,
        system: prompt.system,
        prompt: prompt.user,
        config: { temperature: 0.2 },
        abortSignal: signal,
      });
      for await (const chunk of stream) {
        if (chunk.text) yield chunk.text;
      }
    } catch (error) {
      throw toProviderError(error);
    }
  }
}
