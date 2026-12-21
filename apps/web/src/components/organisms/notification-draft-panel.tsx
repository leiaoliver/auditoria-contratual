"use client";

import { useActionState, useState } from "react";
import { Alert, AlertTitle } from "@/components/atoms/alert";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/atoms/card";
import { Icon } from "@/components/atoms/icon";
import { Skeleton } from "@/components/atoms/skeleton";
import { Textarea } from "@/components/atoms/textarea";
import { AiStatus } from "@/components/molecules/ai-status";
import { useSseStream } from "@/hooks/use-sse-stream";
import type { FormAction } from "@/types/form";
import { RejectDialog } from "./reject-dialog";

interface NotificationDraftPanelProps {
  exceptionId: string;
  /** AUDITOR decide; VIEWER só lê. A API recusa a decisão de quem não pode. */
  canDecide: boolean;
  decideAction: FormAction;
}

/**
 * Minuta de notificação gerada por IA, em streaming. Fica isolada neste painel:
 * o cálculo e a cláusula já estão na tela enquanto ela chega. A minuta é só um
 * rascunho; tem efeito apenas quando o auditor aprova.
 */
export function NotificationDraftPanel({ exceptionId, canDecide, decideAction }: NotificationDraftPanelProps) {
  const stream = useSseStream({ url: `/api/exceptions/${encodeURIComponent(exceptionId)}/notification-draft`, autoStart: true });
  const [edited, setEdited] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [state, dispatch, pending] = useActionState(decideAction, {});

  const draft = edited ?? stream.text;
  const formId = `decision-${exceptionId}`;
  const generating = stream.status === "connecting" || stream.status === "streaming";

  const regenerate = () => {
    setEdited(null);
    void stream.start();
  };

  return (
    <Card role="region" aria-labelledby="draft-title" className="h-full">
      <CardHeader>
        <CardTitle>
          <h2 id="draft-title">Minuta de notificação</h2>
        </CardTitle>
        <CardAction>
          <Badge variant="warning">Requer decisão humana</Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3">
        <AiStatus status={stream.status} />
        {stream.status === "connecting" && !draft ? (
          <div aria-hidden="true" className="flex flex-col gap-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/6" />
          </div>
        ) : (
          <Textarea
            aria-label="Texto da minuta"
            name="notificationDraft"
            form={formId}
            value={draft}
            readOnly={generating || !canDecide}
            aria-busy={generating}
            onChange={(e) => setEdited(e.target.value)}
            className="max-h-96 min-h-64"
          />
        )}
        {stream.status === "error" && (
          <Alert variant="destructive">
            <AlertTitle>{stream.error}</AlertTitle>
          </Alert>
        )}
        {!generating && (
          <Button variant="ghost" onClick={regenerate} className="self-start">
            Gerar novamente
          </Button>
        )}
      </CardContent>

      <CardFooter className="mt-auto flex flex-col items-stretch gap-3 bg-transparent">
        {canDecide ? (
          <>
            {state.message && !state.ok && (
              <Alert variant="destructive">
                <AlertTitle>{state.message}</AlertTitle>
              </Alert>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="destructive" onClick={() => setRejecting(true)} disabled={pending}>
                Rejeitar Alerta
              </Button>
              <form id={formId} action={dispatch}>
                <input type="hidden" name="outcome" value="CONFIRMED" />
                <Button type="submit" disabled={generating || pending || !draft.trim()}>
                  <Icon name="approve" inverted />
                  {pending ? "Registrando…" : "Aprovar e Notificar"}
                </Button>
              </form>
            </div>
            <RejectDialog open={rejecting} onOpenChange={setRejecting} action={decideAction} />
          </>
        ) : (
          <p className="text-caption text-muted-foreground">Perfil somente leitura: a decisão cabe a um auditor.</p>
        )}
      </CardFooter>
    </Card>
  );
}
