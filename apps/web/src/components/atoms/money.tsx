import { cn } from "@/lib/utils";
import { formatMoney, moneySign } from "@/lib/format";

interface MoneyProps {
  /** Valor decimal em texto, como a API devolve; nunca passa por number. */
  value: string | null;
  /** Colore pelo sinal: positivo é cobrança a mais (perigo), negativo a menos. */
  signed?: boolean;
  className?: string;
}

export function Money({ value, signed = false, className }: MoneyProps) {
  if (value === null) return <span className={cn("font-mono text-muted-foreground", className)}>—</span>;
  const sign = moneySign(value);
  const formatted = formatMoney(value);
  return (
    <data
      value={value}
      className={cn(
        "font-mono tabular-nums",
        signed && sign > 0 && "text-destructive",
        signed && sign < 0 && "text-warning",
        className,
      )}
    >
      {signed && sign > 0 ? `+${formatted}` : formatted}
    </data>
  );
}
