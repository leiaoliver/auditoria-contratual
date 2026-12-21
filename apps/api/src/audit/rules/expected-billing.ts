import type { Decimal } from 'decimal.js';
import { formatMoney, money } from '../../common/domain/money.js';
import { resolvePrice, type ResolvedPrice } from '../../contracts/temporal-resolver.js';
import type {
  AuditContext,
  CalculationStep,
  ExpectedValueAdjuster,
  MeasurementFacts,
} from './audit-rule.js';

export interface ExpectedBilling {
  price: ResolvedPrice | null;
  expected: Decimal | null;
  steps: CalculationStep[];
}

/**
 * Valor que deveria ter sido faturado por uma medição: quantidade x preço da
 * LPU vigente na data de execução, depois as etapas da categoria.
 */
export function expectedBilling(
  context: AuditContext,
  measurement: MeasurementFacts,
  adjusters: readonly ExpectedValueAdjuster[],
): ExpectedBilling {
  const steps: CalculationStep[] = [
    { label: 'Competência (data de execução)', value: measurement.executionDate },
  ];

  const price = resolvePrice(context.terms, measurement.itemCode, measurement.executionDate);
  if (!price) {
    steps.push({
      label: `Preço do item ${measurement.itemCode}`,
      value: 'sem preço vigente na LPU',
    });
    return { price: null, expected: null, steps };
  }

  steps.push({
    label: `Preço unitário vigente do item ${measurement.itemCode}`,
    value: price.unitPrice.toFixed(4),
    detail:
      price.amendmentNumber === null
        ? `preço original, desde ${price.validFrom} (id_seq ${price.sourceSeqId})`
        : `aditivo nº ${price.amendmentNumber}, desde ${price.validFrom} (id_seq ${price.sourceSeqId})`,
  });

  let expected = money(measurement.quantity).times(price.unitPrice);
  steps.push({
    label: 'Valor medido',
    value: formatMoney(expected),
    detail: `${measurement.quantity.toFixed()} x ${price.unitPrice.toFixed(4)}`,
  });

  for (const adjuster of adjusters) {
    expected = adjuster.adjust({ context, measurement, expected, steps });
  }

  return { price, expected, steps };
}
