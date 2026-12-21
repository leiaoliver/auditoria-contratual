import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ResilienceService, ResilienceTimeoutError, type ResiliencePolicy } from '@nestjs/resilience';
import type { Env } from '../config/env.js';
import { AI_PROVIDER, isTransient, type AiProvider, type ExtractionResult, type PromptInput } from './ai-provider.js';

const BREAKER = 'ai-provider';

/** Falhas que contam para o circuit breaker: as do provedor, não as do pedido. */
export function isProviderFailure(error: unknown): boolean {
  return error instanceof ResilienceTimeoutError || isTransient(error);
}

/**
 * Acesso resiliente ao modelo: timeout por tentativa, retry com backoff e
 * jitter só para falhas transitórias, e circuit breaker compartilhado entre
 * extração e streaming. Com o circuito aberto, a chamada falha na hora, sem
 * esperar o timeout.
 */
@Injectable()
export class AiGateway {
  private readonly requestPolicy: ResiliencePolicy;
  private readonly streamPolicy: ResiliencePolicy;

  constructor(
    @Inject(AI_PROVIDER) private readonly provider: AiProvider,
    resilience: ResilienceService,
    config: ConfigService<Env, true>,
  ) {
    const timeout = config.get('AI_TIMEOUT_MS', { infer: true });
    this.requestPolicy = resilience.create(
      {
        timeout,
        retry: {
          attempts: 3,
          backoff: { delay: 300, factor: 2, maxDelay: 3000, jitter: 'full' },
          retryIf: (error) => isProviderFailure(error),
        },
        circuitBreaker: {
          name: BREAKER,
          failureRateThreshold: 50,
          minimumCalls: 4,
          openDuration: '30s',
          recordIf: isProviderFailure,
        },
      },
      'ai.request',
    );
    // Streaming não repete: o texto já entregue não pode ser reenviado. Só o
    // tempo até o primeiro trecho é limitado, e o breaker é o mesmo.
    this.streamPolicy = resilience.create({ timeout, circuitBreaker: BREAKER }, 'ai.stream');
  }

  get model(): string {
    return this.provider.model;
  }

  generateStructured(prompt: PromptInput, jsonSchema: Record<string, unknown>): Promise<ExtractionResult> {
    return this.requestPolicy.execute(() => this.provider.generateStructured(prompt, jsonSchema));
  }

  async *streamText(prompt: PromptInput, signal?: AbortSignal): AsyncIterable<string> {
    const iterator = this.provider.streamText(prompt, signal)[Symbol.asyncIterator]();
    const first = await this.streamPolicy.execute(() => iterator.next());
    if (first.done) return;
    yield first.value;
    for (let next = await iterator.next(); !next.done; next = await iterator.next()) {
      yield next.value;
    }
  }
}
