/** Formatação de Server-Sent Events para respostas em streaming. */
export function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  'X-Accel-Buffering': 'no',
} as const;

/**
 * Converte texto em eventos `chunk`, terminando em `done`. Depois que o
 * primeiro byte saiu não há como mudar o status HTTP, então uma falha no meio
 * vira um evento `error` que o cliente usa para oferecer nova tentativa.
 */
export async function* toSse(source: AsyncIterable<string>, done: Record<string, unknown> = {}): AsyncGenerator<string> {
  try {
    for await (const text of source) yield sseEvent('chunk', { text });
    yield sseEvent('done', done);
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    yield sseEvent('error', {
      message: 'A IA não respondeu. Os dados financeiros não são afetados; tente novamente.',
      code: typeof code === 'string' ? code : 'AI_UNAVAILABLE',
    });
  }
}
