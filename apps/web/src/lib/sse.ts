/** Evento de Server-Sent Events, no formato emitido pela API (chunk, done, error). */
export interface SseEvent {
  event: string;
  data: unknown;
}

/**
 * Parser incremental de SSE: recebe trechos de texto do jeito que chegam da
 * rede (um evento pode vir partido em dois trechos) e devolve os eventos
 * completos. O que sobra fica guardado até o próximo trecho.
 */
export function createSseParser() {
  let buffer = "";

  function parseBlock(block: string): SseEvent | null {
    let event = "message";
    const dataLines: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""));
    }
    if (dataLines.length === 0) return null;
    const raw = dataLines.join("\n");
    try {
      return { event, data: JSON.parse(raw) };
    } catch {
      return { event, data: raw };
    }
  }

  return {
    push(chunk: string): SseEvent[] {
      buffer += chunk;
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? "";
      return blocks.map(parseBlock).filter((e): e is SseEvent => e !== null);
    },
    flush(): SseEvent[] {
      const rest = buffer.trim();
      buffer = "";
      const event = rest ? parseBlock(rest) : null;
      return event ? [event] : [];
    },
  };
}
