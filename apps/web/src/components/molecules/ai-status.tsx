import type { StreamStatus } from "@/hooks/use-sse-stream";
import { cn } from "@/lib/utils";

const TEXT: Record<StreamStatus, string> = {
  idle: "Aguardando",
  connecting: "Consultando a IA…",
  streaming: "Gerando a minuta…",
  done: "Rascunho gerado por IA",
  error: "A IA não respondeu",
};

const DOT: Record<StreamStatus, string> = {
  idle: "bg-border",
  connecting: "bg-warning animate-pulse",
  streaming: "bg-warning animate-pulse",
  done: "bg-success",
  error: "bg-destructive",
};

/** Estado da geração por IA; o texto é anunciado ao mudar. */
export function AiStatus({ status, labels = {} }: { status: StreamStatus; labels?: Partial<Record<StreamStatus, string>> }) {
  return (
    <p role="status" className="flex items-center gap-2 text-caption font-semibold text-muted-foreground">
      <span aria-hidden="true" className={cn("size-2 rounded-full", DOT[status])} />
      {labels[status] ?? TEXT[status]}
    </p>
  );
}
