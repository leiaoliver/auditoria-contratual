import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function KpiStat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "destructive" }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={cn("font-mono text-title font-semibold text-foreground", tone === "destructive" && "text-destructive")}>{value}</dd>
      {hint && <dd className="text-caption text-muted-foreground">{hint}</dd>}
    </div>
  );
}
