import { Decimal } from 'decimal.js';

/** Decimal com precisão suficiente para dinheiro; arredondamento bancário só na exibição. */
export const Money = Decimal.clone({ precision: 34, rounding: Decimal.ROUND_HALF_EVEN });
export type Money = Decimal;

export function money(value: Decimal.Value | { toString(): string }): Decimal {
  return new Money(typeof value === 'object' && !(value instanceof Decimal) ? value.toString() : value);
}

/** Arredonda para centavos (meio para o par), como o valor é gravado em numeric(15,2). */
export function cents(value: Decimal): Decimal {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
}

/** Texto com 2 casas, formato estável para JSON e para a memória de cálculo. */
export function formatMoney(value: Decimal): string {
  return cents(value).toFixed(2);
}
