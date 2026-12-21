import { Badge } from "@/components/atoms/badge";
import type { Clause } from "@/types/api";
import { EVENT_STATUS_LABELS } from "@/lib/labels";

/** Cláusula literal que fundamenta a exceção, com a fonte de onde foi tirada. */
export function ClauseCard({ clause }: { clause: Clause }) {
  const { source } = clause;
  const origin = source.kind === "LEGAL_DOCUMENT" ? (source.fileName ?? "Documento jurídico") : "Evento contratual";
  return (
    <figure className="flex flex-col gap-3">
      <blockquote className="whitespace-pre-line rounded-lg border border-border bg-clause p-4 text-body leading-relaxed text-on-clause">
        {clause.text}
      </blockquote>
      <figcaption className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
        Fonte: <span className="font-mono">{origin}</span>
        {source.status && source.status in EVENT_STATUS_LABELS && (
          <Badge variant={source.status === "APPROVED" ? "success" : "warning"} mono>
            {EVENT_STATUS_LABELS[source.status as keyof typeof EVENT_STATUS_LABELS]}
          </Badge>
        )}
      </figcaption>
    </figure>
  );
}
