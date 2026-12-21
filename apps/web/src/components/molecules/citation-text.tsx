import { Fragment } from "react";
import type { EventType } from "@/types/api";
import { EVENT_TYPE_LABELS } from "@/lib/labels";

const CITATION = /\[evento:([^\]]+)\]/g;

/** Texto da IA com as citações [evento:ID] trocadas por selos com o tipo do evento. */
export function CitationText({ text, events }: { text: string; events: Record<string, EventType> }) {
  const parts: Array<string | { id: string }> = [];
  let last = 0;
  for (const match of text.matchAll(CITATION)) {
    parts.push(text.slice(last, match.index));
    parts.push({ id: match[1].trim() });
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));

  return (
    <p className="whitespace-pre-line text-body leading-relaxed text-foreground">
      {parts.map((part, i) =>
        typeof part === "string" ? (
          <Fragment key={i}>{part}</Fragment>
        ) : (
          <cite
            key={i}
            title={`Evento ${part.id}`}
            className="mx-0.5 rounded-sm border border-border bg-clause px-1.5 py-0.5 font-mono text-caption not-italic text-on-clause"
          >
            {events[part.id] ? EVENT_TYPE_LABELS[events[part.id]] : "Evento"}
          </cite>
        ),
      )}
    </p>
  );
}
