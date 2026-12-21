"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createSseParser } from "@/lib/sse";

export type StreamStatus = "idle" | "connecting" | "streaming" | "done" | "error";

export interface SseStreamState {
  status: StreamStatus;
  text: string;
  error: string | null;
}

interface Options {
  url: string;
  method?: "GET" | "POST";
  /** Começa ao montar o componente (a minuta); sem isso, espera `start` (o Q&A). */
  autoStart?: boolean;
}

const FALLBACK_ERROR = "A IA não respondeu. Os dados financeiros não são afetados; tente novamente.";

/**
 * Consome um stream SSE da API (eventos chunk, done e error) com fetch, porque
 * EventSource não envia POST. O texto vai sendo acumulado a cada trecho; sair
 * da tela ou começar de novo cancela a chamada em andamento.
 */
export function useSseStream({ url, method = "GET", autoStart = false }: Options) {
  const [state, setState] = useState<SseStreamState>({ status: "idle", text: "", error: null });
  const controller = useRef<AbortController | null>(null);

  const start = useCallback(
    async (body?: unknown) => {
      controller.current?.abort();
      const abort = new AbortController();
      controller.current = abort;
      setState({ status: "connecting", text: "", error: null });

      const fail = (message: string) => {
        if (!abort.signal.aborted) setState((s) => ({ ...s, status: "error", error: message }));
      };

      try {
        const response = await fetch(url, {
          method,
          signal: abort.signal,
          headers: body === undefined ? undefined : { "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (!response.ok || !response.body) {
          const problem = (await response.json().catch(() => null)) as { detail?: string } | null;
          return fail(problem?.detail ?? FALLBACK_ERROR);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        const parser = createSseParser();
        let finished = false;

        const handle = (events: ReturnType<typeof parser.push>) => {
          for (const { event, data } of events) {
            if (event === "chunk") {
              const text = (data as { text?: string }).text ?? "";
              setState((s) => ({ ...s, status: "streaming", text: s.text + text }));
            } else if (event === "done") {
              finished = true;
              setState((s) => ({ ...s, status: "done" }));
            } else if (event === "error") {
              finished = true;
              fail((data as { message?: string }).message ?? FALLBACK_ERROR);
            }
          }
        };

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          handle(parser.push(decoder.decode(value, { stream: true })));
        }
        handle(parser.flush());
        if (!finished) fail(FALLBACK_ERROR);
      } catch {
        fail(FALLBACK_ERROR);
      }
    },
    [url, method],
  );

  const cancel = useCallback(() => controller.current?.abort(), []);

  useEffect(() => {
    // Começar o stream ao montar é justamente sincronizar com um sistema externo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (autoStart) void start();
    return () => controller.current?.abort();
  }, [autoStart, start]);

  return { ...state, start, cancel };
}
