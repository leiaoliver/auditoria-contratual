"use client";

import { useActionState } from "react";
import { Alert, AlertTitle } from "@/components/atoms/alert";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/atoms/card";
import { DateText } from "@/components/atoms/date-text";
import { Icon } from "@/components/atoms/icon";
import { Textarea } from "@/components/atoms/textarea";
import { EmptyState } from "@/components/molecules/empty-state";
import { EVENT_TYPE_LABELS } from "@/lib/labels";
import type { ListedEvent } from "@/types/api";
import type { FormAction } from "@/types/form";

interface EventReviewListProps {
  events: ListedEvent[];
  canReview: boolean;
  reviewAction: FormAction;
}

/**
 * Eventos que a IA extraiu dos documentos. Nascem pendentes e só entram no
 * cálculo depois que um auditor os aprova.
 */
export function EventReviewList({ events, canReview, reviewAction }: EventReviewListProps) {
  const [state, dispatch, pending] = useActionState(reviewAction, {});

  return (
    <div className="flex flex-col gap-4">
      {state.message && (
        <Alert variant={state.ok ? "success" : "destructive"} role={state.ok ? "status" : "alert"}>
          <AlertTitle>{state.message}</AlertTitle>
        </Alert>
      )}
      {events.length === 0 ? (
        <EmptyState>Nenhum evento aguardando revisão.</EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {events.map((event) => (
            <li key={event.id}>
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <h3>{EVENT_TYPE_LABELS[event.type]}</h3>
                    <span className="font-mono text-caption font-normal text-muted-foreground">{event.contract.code}</span>
                    <Badge variant="warning">{event.origin === "AI_EXTRACTION" ? "Extraído por IA" : "Dados de origem"}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <dl className="flex flex-wrap gap-x-6 gap-y-1 text-caption text-muted-foreground">
                    <div>
                      <dt className="inline">Início do efeito: </dt>
                      <dd className="inline font-mono text-foreground">
                        <DateText value={event.effectiveFrom} />
                      </dd>
                    </div>
                    {event.effectiveTo && (
                      <div>
                        <dt className="inline">Fim do efeito: </dt>
                        <dd className="inline font-mono text-foreground">
                          <DateText value={event.effectiveTo} />
                        </dd>
                      </div>
                    )}
                  </dl>
                  {event.literalExcerpt && (
                    <blockquote className="rounded-lg border border-border bg-clause p-3 leading-relaxed text-on-clause">
                      {event.literalExcerpt}
                    </blockquote>
                  )}
                </CardContent>
                {canReview && (
                  <CardFooter className="bg-transparent">
                    <form action={dispatch} className="flex w-full flex-col gap-2">
                      <input type="hidden" name="eventId" value={event.id} />
                      <Textarea name="reviewNote" aria-label={`Nota da revisão do evento ${event.contract.code}`} className="min-h-16" />
                      <div className="flex justify-end gap-2">
                        <Button type="submit" name="status" value="REJECTED" variant="destructive" disabled={pending}>
                          Rejeitar evento
                        </Button>
                        <Button type="submit" name="status" value="APPROVED" disabled={pending}>
                          <Icon name="approve" inverted />
                          Aprovar evento
                        </Button>
                      </div>
                    </form>
                  </CardFooter>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
