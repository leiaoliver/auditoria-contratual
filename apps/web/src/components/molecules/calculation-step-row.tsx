import { TableCell, TableHead, TableRow } from "@/components/atoms/table";
import { formatStepValue } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CalculationStep } from "@/types/api";

/** Uma linha da memória de cálculo, exatamente como o motor determinístico a registrou. */
export function CalculationStepRow({ step, index, emphasis = false }: { step: CalculationStep; index: number; emphasis?: boolean }) {
  return (
    <TableRow className={cn("hover:bg-transparent", emphasis && "bg-destructive-soft hover:bg-destructive-soft")}>
      <TableCell className="w-8 align-top font-mono text-caption text-muted-foreground">
        {String(index + 1).padStart(2, "0")}
      </TableCell>
      <TableHead scope="row" className="h-auto py-2 align-top text-body font-normal whitespace-normal text-foreground">
        {step.label}
        {step.detail && <span className="block text-caption text-muted-foreground">{step.detail}</span>}
      </TableHead>
      <TableCell
        className={cn(
          "text-right align-top font-mono text-body tabular-nums",
          emphasis ? "font-semibold text-destructive" : "text-foreground",
        )}
      >
        {formatStepValue(step.value)}
      </TableCell>
    </TableRow>
  );
}
