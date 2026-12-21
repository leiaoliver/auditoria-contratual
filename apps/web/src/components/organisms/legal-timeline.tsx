import Link from "next/link";
import { Alert, AlertDescription, AlertTitle } from "@/components/atoms/alert";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/atoms/card";
import { DateText } from "@/components/atoms/date-text";
import { Input } from "@/components/atoms/input";
import { Label } from "@/components/atoms/label";
import { VersionCard } from "@/components/molecules/version-card";
import { EVENT_STATUS_LABELS, EVENT_TYPE_LABELS, SITUATION_LABELS } from "@/lib/labels";
import type { EventType, Timeline } from "@/types/api";

interface LegalTimelineProps {
  timeline: Timeline;
  /** Página atual, para onde o seletor de competência envia. */
  action: string;
  /** Competência da exceção, para voltar a ela depois de explorar outras datas. */
  exceptionCompetence?: string | null;
}

/**
 * Linha do tempo jurídica: versões do contrato montadas pela API a partir dos
 * eventos aprovados, com destaque para a que vale na competência escolhida.
 */
export function LegalTimeline({ timeline, action, exceptionCompetence }: LegalTimelineProps) {
  const typeOf = new Map<string, EventType>(timeline.events.map((e) => [e.id, e.type]));
  const typesOf = (ids: string[]) => ids.map((id) => typeOf.get(id)).filter((t): t is EventType => !!t);
  const pending = timeline.events.filter((e) => e.status === "PENDING_REVIEW");
  const state = timeline.stateAtCompetence;
  const governing = typesOf(state.governingEventIds);

  return (
    <Card role="region" aria-labelledby="timeline-title">
      <CardHeader>
        <CardTitle>
          <h2 id="timeline-title">Linha do tempo jurídica</h2>
        </CardTitle>
        <CardAction>
          <form action={action} className="flex items-center gap-2">
            <Label htmlFor="competencia" className="text-caption uppercase tracking-wide text-muted-foreground">
              Competência
            </Label>
            <Input id="competencia" name="competencia" type="date" defaultValue={timeline.competence} required className="w-40" />
            <Button type="submit" variant="outline">
              Aplicar
            </Button>
            {exceptionCompetence && exceptionCompetence !== timeline.competence && (
              <Button asChild variant="link">
                <Link href={action}>Voltar à competência da exceção</Link>
              </Button>
            )}
          </form>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <ol aria-label="Versões do contrato" className="flex gap-3 overflow-x-auto pb-1">
          {timeline.versions.map((version) => (
            <VersionCard key={version.from} version={version} eventTypes={typesOf(version.governingEventIds)} />
          ))}
        </ol>

        <p role="status" aria-label="Resolução temporal" className="rounded-lg border border-border bg-muted px-4 py-3">
          <span className="mr-2 font-mono text-caption font-semibold uppercase tracking-wide text-muted-foreground">
            Resolução temporal
          </span>
          Em <DateText value={timeline.competence} className="font-mono font-semibold" />, o contrato está{" "}
          <strong>{SITUATION_LABELS[state.situation].toLowerCase()}</strong>, com vigência até{" "}
          <DateText value={state.cutoffDate ?? state.termEnd} className="font-mono" />
          {governing.length > 0 && <> por efeito de: {governing.map((t) => EVENT_TYPE_LABELS[t]).join(", ")}</>}. Preço e
          vigência são resolvidos pela data de execução do serviço.
        </p>

        {pending.length > 0 && (
          <section aria-labelledby="pending-title" className="flex flex-col gap-2">
            <h3 id="pending-title" className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
              Fora do cálculo até a revisão humana
            </h3>
            <ul className="flex flex-col gap-2">
              {pending.map((event) => (
                <li key={event.id}>
                  <Alert role="note" className="border-dashed border-warning">
                    <AlertTitle className="flex flex-wrap items-center gap-3">
                      <Badge variant="warning" mono>
                        {EVENT_STATUS_LABELS[event.status]}
                      </Badge>
                      {EVENT_TYPE_LABELS[event.type]}
                      <span className="font-normal text-caption text-muted-foreground">
                        a partir de <DateText value={event.effectiveFrom} />
                      </span>
                    </AlertTitle>
                    {event.literalExcerpt && (
                      <AlertDescription className="text-caption">
                        <q>{event.literalExcerpt}</q>
                      </AlertDescription>
                    )}
                  </Alert>
                </li>
              ))}
            </ul>
          </section>
        )}
      </CardContent>
    </Card>
  );
}
