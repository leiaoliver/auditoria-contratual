import { formatMoney } from '../../common/domain/money.js';
import type { ExpectedValueAdjuster } from '../rules/audit-rule.js';

/**
 * Deflator de SLA proporcional: abaixo da meta, o valor devido é
 * valor medido x (SLA atingido / meta). Na meta ou acima, nada muda.
 */
export const slaDeflatorAdjuster: ExpectedValueAdjuster = {
  code: 'SLA_DEFLATOR',
  adjust({ context, measurement, expected, steps }) {
    const target = context.settings.slaTarget;
    if (measurement.slaPct === null) {
      steps.push({ label: 'SLA atingido', value: 'não informado', detail: 'deflator não aplicado' });
      return expected;
    }
    if (measurement.slaPct.greaterThanOrEqualTo(target)) {
      steps.push({ label: 'SLA atingido', value: `${measurement.slaPct.toFixed(2)}%`, detail: `meta ${target.toFixed(2)}%: sem deflator` });
      return expected;
    }
    const factor = measurement.slaPct.dividedBy(target);
    const deflated = expected.times(factor);
    steps.push(
      { label: 'SLA atingido', value: `${measurement.slaPct.toFixed(2)}%`, detail: `abaixo da meta de ${target.toFixed(2)}%` },
      { label: 'Fator do deflator (SLA / meta)', value: factor.toFixed(6) },
      { label: 'Valor devido após deflator', value: formatMoney(deflated) },
    );
    return deflated;
  },
};
