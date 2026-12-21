import { Badge } from "@/components/atoms/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/card";
import { formatDateTime } from "@/lib/format";
import { REJECTION_REASON_LABELS } from "@/lib/labels";
import type { Decision } from "@/types/api";

/** Registro da decisão humana, no lugar das ações depois que a exceção é decidida. */
export function DecisionRecord({ decisions }: { decisions: Decision[] }) {
  return (
    <Card role="region" aria-labelledby="decision-title" className="h-full">
      <CardHeader>
        <CardTitle>
          <h2 id="decision-title">Decisão registrada</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {decisions.length === 0 ? (
          <p className="text-muted-foreground">Sem decisão registrada.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {decisions.map((decision) => (
              <li key={decision.id} className="flex flex-col gap-2 rounded-lg border border-border bg-muted p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={decision.outcome === "CONFIRMED" ? "success" : "secondary"} mono>
                    {decision.outcome === "CONFIRMED" ? "Confirmada" : "Rejeitada"}
                  </Badge>
                  <span className="text-caption text-muted-foreground">
                    por {decision.decidedBy} em {formatDateTime(decision.createdAt)}
                  </span>
                </div>
                {decision.rejectionReason && <p className="font-semibold">{REJECTION_REASON_LABELS[decision.rejectionReason]}</p>}
                {decision.comment && <p className="whitespace-pre-line">{decision.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
