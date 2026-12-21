import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/atoms/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/atoms/card";
import { DateText } from "@/components/atoms/date-text";
import { Money } from "@/components/atoms/money";
import { KpiStat } from "@/components/molecules/kpi-stat";
import { moneySign } from "@/lib/format";
import { SITUATION_LABELS } from "@/lib/labels";
import type { ContractDetail } from "@/types/api";

/** Cabeçalho do workspace: contrato, saldo e vigência, todos calculados pela API. */
export function ContractSummary({ contract, actions }: { contract: ContractDetail; actions?: ReactNode }) {
  return (
    <Card aria-labelledby="contract-title" role="region">
      <CardHeader>
        <CardDescription className="font-mono text-caption uppercase tracking-wide">
          Contrato · Regional {contract.regional}
        </CardDescription>
        <CardTitle>
          <h1 id="contract-title" className="text-display">
            {contract.code} <span className="text-muted-foreground">· {contract.category}</span>
          </h1>
        </CardTitle>
        <CardAction className="flex items-center gap-2">
          {contract.pendingReviewEvents > 0 && (
            <Badge variant="warning" asChild>
              <Link href="/reviews">{contract.pendingReviewEvents} evento(s) aguardando revisão</Link>
            </Badge>
          )}
          {actions}
        </CardAction>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-6 border-t border-border pt-4 md:grid-cols-5">
          <KpiStat label="Teto contratual" value={<Money value={contract.balance.ceiling} />} />
          <KpiStat label="Consumido" value={<Money value={contract.balance.consumed} />} />
          <KpiStat
            label="Saldo disponível"
            value={<Money value={contract.balance.available} />}
            tone={moneySign(contract.balance.available) < 0 ? "destructive" : undefined}
          />
          <KpiStat label="Situação hoje" value={SITUATION_LABELS[contract.situationToday]} />
          <KpiStat
            label="Vigência"
            value={<DateText value={contract.currentTermEnd} />}
            hint={
              <>
                desde <DateText value={contract.startDate} />
              </>
            }
          />
        </dl>
      </CardContent>
    </Card>
  );
}
