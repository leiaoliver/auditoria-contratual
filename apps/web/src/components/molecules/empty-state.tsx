import type { ReactNode } from "react";

/** Aviso de lista vazia, no mesmo formato em todas as telas. */
export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-border p-6 text-center text-body text-muted-foreground">{children}</p>;
}
