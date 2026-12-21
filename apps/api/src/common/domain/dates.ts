/**
 * Datas de negócio trafegam como texto ISO 'YYYY-MM-DD'. Sem hora e sem fuso,
 * a comparação é lexicográfica e o dia nunca muda conforme o fuso do servidor.
 */
export type IsoDate = string;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const BR_DATE = /^(\d{2})\/(\d{2})\/(\d{4})$/;

function assertValid(year: number, month: number, day: number, raw: string): void {
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new Error(`Data inexistente: ${raw}`);
  }
}

/** Converte 'DD/MM/YYYY' (formato da origem) para 'YYYY-MM-DD'. */
export function parseBrDate(raw: string): IsoDate {
  const match = BR_DATE.exec(raw.trim());
  if (!match) throw new Error(`Data fora do formato DD/MM/YYYY: ${raw}`);
  const [, dd, mm, yyyy] = match;
  assertValid(Number(yyyy), Number(mm), Number(dd), raw);
  return `${yyyy}-${mm}-${dd}`;
}

export function parseIsoDate(raw: string): IsoDate {
  const match = ISO_DATE.exec(raw);
  if (!match) throw new Error(`Data fora do formato YYYY-MM-DD: ${raw}`);
  assertValid(Number(match[1]), Number(match[2]), Number(match[3]), raw);
  return raw;
}

/**
 * Converte o Date que o driver devolve para colunas `date` (meia-noite UTC)
 * em IsoDate. Usa os campos UTC de propósito: getDate() local mudaria o dia.
 */
export function toIsoDate(value: Date): IsoDate {
  return value.toISOString().slice(0, 10);
}

/** IsoDate para o Date que o Prisma grava em colunas `date`. */
export function toDbDate(value: IsoDate): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function addDays(value: IsoDate, days: number): IsoDate {
  const date = toDbDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

export function isBetween(value: IsoDate, from: IsoDate, to: IsoDate | null): boolean {
  return value >= from && (to === null || value <= to);
}
