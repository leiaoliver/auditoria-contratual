import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/atoms/card";
import { DateText } from "@/components/atoms/date-text";
import { Money } from "@/components/atoms/money";
import { Table, TableBody, TableCaption } from "@/components/atoms/table";
import { CalculationStepRow } from "@/components/molecules/calculation-step-row";
import type { Workspace } from "@/types/api";

type CalculationPanelProps = Pick<Workspace, "calculation" | "expectedAmount" | "chargedAmount" | "difference">;

const TOTALS = [
  { label: "Esperado", key: "expectedAmount" },
  { label: "Cobrado", key: "chargedAmount" },
  { label: "Diferença", key: "difference" },
] as const;

/** Memória de cálculo determinística: cada passo como o motor de regras o gravou. */
export function CalculationPanel({ calculation, ...amounts }: CalculationPanelProps) {
  const lastIndex = calculation.steps.length - 1;
  return (
    <Card role="region" aria-labelledby="calc-title" className="h-full">
      <CardHeader>
        <CardTitle>
          <h2 id="calc-title">Memória de cálculo</h2>
        </CardTitle>
        <CardDescription>{calculation.summary}</CardDescription>
        <CardAction className="font-mono text-caption text-muted-foreground">determinística</CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Table>
          <TableCaption className="sr-only">Passos do cálculo</TableCaption>
          <TableBody>
            {calculation.steps.map((step, index) => (
              <CalculationStepRow
                key={`${index}-${step.label}`}
                step={step}
                index={index}
                emphasis={index === lastIndex && step.label.startsWith("Diferença")}
              />
            ))}
          </TableBody>
        </Table>
        <dl className="grid grid-cols-3 gap-3 border-t border-border pt-4 text-caption text-muted-foreground">
          {TOTALS.map(({ label, key }) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd className="text-body text-foreground">
                <Money value={amounts[key]} signed={key === "difference"} className={key === "difference" ? "font-semibold" : undefined} />
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
      <CardFooter className="mt-auto bg-transparent text-caption text-muted-foreground">
        <p>
          Calculado em <DateText value={calculation.referenceDate} />.
        </p>
      </CardFooter>
    </Card>
  );
}
