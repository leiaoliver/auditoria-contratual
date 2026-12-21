import type { ReactNode } from "react";

/** Estrutura do cockpit: cabeçalho, fila à esquerda e área de trabalho. */
export function CockpitTemplate({ header, queue, children }: { header: ReactNode; queue?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      {header}
      <div className="flex flex-1">
        {queue && (
          <aside aria-label="Fila" className="w-queue min-w-0 shrink-0 overflow-hidden border-r border-border bg-muted p-4">
            {queue}
          </aside>
        )}
        <main className="flex min-w-0 flex-1 flex-col gap-6 p-6">{children}</main>
      </div>
    </div>
  );
}
