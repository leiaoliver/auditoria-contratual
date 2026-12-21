"use client";

import { useState, type FormEvent } from "react";
import { Alert, AlertTitle } from "@/components/atoms/alert";
import { Button } from "@/components/atoms/button";
import { Field, FieldDescription, FieldLabel } from "@/components/atoms/field";
import { Icon } from "@/components/atoms/icon";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/atoms/sheet";
import { Textarea } from "@/components/atoms/textarea";
import { AiStatus } from "@/components/molecules/ai-status";
import { CitationText } from "@/components/molecules/citation-text";
import { useSseStream } from "@/hooks/use-sse-stream";
import type { EventType } from "@/types/api";

interface AskDrawerProps {
  contractCode: string;
  /** Tipo de cada evento do contrato, para nomear as citações da resposta. */
  events: Record<string, EventType>;
}

const ASK_LABELS = {
  connecting: "Consultando o contrato…",
  streaming: "Respondendo…",
  done: "Resposta gerada por IA · confira os eventos citados",
};

/** Perguntas em linguagem natural sobre o contrato, respondidas com citação dos eventos. */
export function AskDrawer({ contractCode, events }: AskDrawerProps) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const stream = useSseStream({ url: `/api/contracts/${encodeURIComponent(contractCode)}/ask`, method: "POST" });
  const busy = stream.status === "connecting" || stream.status === "streaming";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = question.trim();
    if (text.length < 3) return;
    setAsked(text);
    void stream.start({ question: text });
  };

  return (
    <Sheet onOpenChange={(open) => !open && stream.cancel()}>
      <SheetTrigger asChild>
        <Button variant="outline">
          <Icon name="ask-contract" />
          Perguntar ao contrato
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="p-6 pb-0">
          <SheetTitle className="font-heading text-title">Perguntar ao contrato {contractCode}</SheetTitle>
          <SheetDescription>
            A resposta vem da IA a partir dos eventos do contrato e cita cada fonte. Valores e saldos estão na memória de cálculo.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-6 pb-6">
          <form onSubmit={submit} className="flex flex-col gap-3">
            <Field>
              <FieldLabel htmlFor="question">Pergunta</FieldLabel>
              <Textarea id="question" value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} className="min-h-20" />
              <FieldDescription>Ex.: o contrato estava suspenso em maio de 2025?</FieldDescription>
            </Field>
            <Button type="submit" disabled={busy || question.trim().length < 3} className="self-end">
              Perguntar
            </Button>
          </form>
          {asked && (
            <section aria-label="Resposta" className="flex flex-col gap-3 border-t border-border pt-4">
              <p className="font-semibold">{asked}</p>
              <AiStatus status={stream.status} labels={ASK_LABELS} />
              {stream.text && <CitationText text={stream.text} events={events} />}
              {stream.status === "error" && (
                <Alert variant="destructive">
                  <AlertTitle>{stream.error}</AlertTitle>
                </Alert>
              )}
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
