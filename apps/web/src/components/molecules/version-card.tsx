import { Badge } from "@/components/atoms/badge";
import { DateText } from "@/components/atoms/date-text";
import { Money } from "@/components/atoms/money";
import type { ContractVersion, EventType } from "@/types/api";
import { cn } from "@/lib/utils";
import { EVENT_TYPE_LABELS, SITUATION_LABELS } from "@/lib/labels";

interface VersionCardProps {
  version: ContractVersion;
  /** Tipos dos eventos que criaram a versão, para dizer de onde ela veio. */
  eventTypes: EventType[];
}

/**
 * De onde a versão veio: dos eventos que a criaram ou, se o preço mudou pela
 * tabela de LPU da origem, do número do aditivo informado nela.
 */
function originOf(version: ContractVersion, eventTypes: EventType[]): string {
  if (eventTypes.length) return eventTypes.map((t) => EVENT_TYPE_LABELS[t]).join(" + ");
  const amendments = [...new Set(version.prices.map((p) => p.amendmentNumber).filter((n): n is number => n !== null))];
  if (amendments.length) return amendments.map((n) => `Aditivo nº ${n} (LPU)`).join(" + ");
  return "Contrato original";
}

/** Uma versão do contrato na linha do tempo; a vigente na competência fica em destaque. */
export function VersionCard({ version, eventTypes }: VersionCardProps) {
  const origin = originOf(version, eventTypes);
  return (
    <li
      aria-current={version.current ? "true" : undefined}
      className={cn(
        "flex min-w-52 flex-col gap-2 rounded-lg border p-4",
        version.current ? "border-primary bg-primary text-white" : "border-border bg-card text-foreground",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn("font-mono text-caption", version.current ? "text-on-primary-muted" : "text-muted-foreground")}>
          <DateText value={version.from} /> – {version.to ? <DateText value={version.to} /> : "em diante"}
        </span>
        {version.current && <Badge variant="accent" mono>Vigente na competência</Badge>}
      </div>
      <p className="font-heading text-lead font-semibold">{origin}</p>
      <dl className={cn("grid grid-cols-2 gap-x-3 gap-y-1 text-caption", version.current ? "text-on-primary-muted" : "text-muted-foreground")}>
        <dt>Situação</dt>
        <dd className={version.current ? "text-white" : "text-foreground"}>{SITUATION_LABELS[version.situation]}</dd>
        <dt>Fim da vigência</dt>
        <dd className={version.current ? "text-white" : "text-foreground"}>
          <DateText value={version.cutoffDate ?? version.termEnd} />
        </dd>
        <dt>Teto</dt>
        <dd className={version.current ? "text-white" : "text-foreground"}>
          <Money value={version.ceiling} />
        </dd>
        {version.prices.map((price) => (
          <div key={price.itemCode} className="contents">
            <dt>Preço {price.itemCode}</dt>
            <dd className={cn("font-mono", version.current ? "text-white" : "text-foreground")}>{price.unitPrice}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
