/**
 * Formatação para exibição. A API manda dinheiro como texto decimal ("1125.00")
 * para não perder precisão; aqui ele só muda de formato, sem virar number.
 */

export function formatMoney(value: string, { withSymbol = true }: { withSymbol?: boolean } = {}): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return value;
  const [, sign, integer, fraction = ""] = match;
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const cents = fraction.padEnd(2, "0").slice(0, 2);
  const number = `${grouped},${cents}`;
  const isZero = /^0+$/.test(integer) && /^0*$/.test(fraction);
  const prefix = sign && !isZero ? "−" : "";
  return withSymbol ? `${prefix}R$ ${number}` : `${prefix}${number}`;
}

/** Sinal de um valor decimal em texto: -1, 0 ou 1. */
export function moneySign(value: string): -1 | 0 | 1 {
  const trimmed = value.trim();
  if (/^-?0*(\.0*)?$/.test(trimmed)) return 0;
  return trimmed.startsWith("-") ? -1 : 1;
}

/** "2025-09-30" → "30/09/2025". Só reordena o texto: sem Date, sem fuso. */
export function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso;
}

/** Data e hora ISO (com fuso) no horário local, para registros de auditoria. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/**
 * Valor de um passo da memória de cálculo. Os passos misturam datas, preços
 * com 4 casas, percentuais e fatores: só formata o que é inequívoco (data ISO
 * e dinheiro com 2 casas) e mostra o resto exatamente como o motor calculou.
 */
export function formatStepValue(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  if (/^-?\d+\.\d{2}$/.test(value)) return formatMoney(value, { withSymbol: false });
  return value;
}
