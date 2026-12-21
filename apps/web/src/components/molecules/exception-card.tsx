import Link from "next/link";
import { Badge, type BadgeVariant } from "@/components/atoms/badge";
import { DateText } from "@/components/atoms/date-text";
import { Money } from "@/components/atoms/money";
import type { ExceptionStatus, ExceptionSummary, Severity } from "@/types/api";
import { cn } from "@/lib/utils";
import { EXCEPTION_STATUS_LABELS, SEVERITY_LABELS, ruleLabel } from "@/lib/labels";

export const SEVERITY_VARIANT: Record<Severity, BadgeVariant> = { HIGH: "destructive", MEDIUM: "warning", LOW: "secondary" };
export const STATUS_VARIANT: Record<ExceptionStatus, BadgeVariant> = { OPEN: "accent", CONFIRMED: "success", DISMISSED: "secondary" };

/** Item da fila de exceções: regra, contrato, origem e diferença. */
export function ExceptionCard({ exception, href, active = false }: { exception: ExceptionSummary; href: string; active?: boolean }) {
  const source = exception.measurement
    ? `Boletim ${exception.measurement.bulletinId} · ${exception.measurement.itemCode}`
    : exception.invoice
      ? `${exception.invoice.type} ${exception.invoice.docNumber}`
      : null;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-col gap-2 rounded-lg border p-4 transition-colors",
        active ? "border-primary bg-card shadow-sm" : "border-border bg-background hover:bg-card",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <Badge variant={SEVERITY_VARIANT[exception.severity]}>{SEVERITY_LABELS[exception.severity]}</Badge>
        <span className="font-mono text-caption text-muted-foreground">{exception.contract.code}</span>
      </div>
      <p className="text-body font-semibold text-foreground">{ruleLabel(exception.ruleCode)}</p>
      {source && <p className="text-caption text-muted-foreground">{source}</p>}
      <div className="flex items-end justify-between gap-2">
        <span className="text-caption text-muted-foreground">
          Competência <DateText value={exception.competenceDate} />
        </span>
        <Money value={exception.difference} signed className="text-body font-semibold" />
      </div>
      {exception.status !== "OPEN" && (
        <Badge variant={STATUS_VARIANT[exception.status]} mono>
          {EXCEPTION_STATUS_LABELS[exception.status]}
        </Badge>
      )}
    </Link>
  );
}
