import { formatDate } from "@/lib/format";

/** Data YYYY-MM-DD da API exibida como DD/MM/AAAA, sem conversão de fuso. */
export function DateText({ value, className }: { value: string | null; className?: string }) {
  if (!value) return <span className={className}>—</span>;
  return (
    <time dateTime={value} className={className}>
      {formatDate(value)}
    </time>
  );
}
