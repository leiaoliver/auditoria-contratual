import { Card, CardContent, CardHeader, CardTitle } from "@/components/atoms/card";
import { ClauseCard } from "@/components/molecules/clause-card";
import type { Clause } from "@/types/api";

export function ClausePanel({ clause }: { clause: Clause | null }) {
  return (
    <Card role="region" aria-labelledby="clause-title" className="h-full">
      <CardHeader>
        <CardTitle>
          <h2 id="clause-title">Cláusula literal</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {clause ? (
          <ClauseCard clause={clause} />
        ) : (
          <p className="text-muted-foreground">Nenhuma cláusula localizada para esta regra. A memória de cálculo é a referência.</p>
        )}
      </CardContent>
    </Card>
  );
}
