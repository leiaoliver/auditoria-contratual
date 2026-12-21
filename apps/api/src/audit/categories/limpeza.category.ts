import type { CategoryPlugin } from '../rules/audit-rule.js';
import { slaDeflatorAdjuster } from './sla-deflator.adjuster.js';

/** Categoria LIMP (limpeza): o valor devido sofre deflator quando o SLA fica abaixo da meta. */
export const limpezaCategory: CategoryPlugin = {
  category: 'LIMP',
  adjusters: [slaDeflatorAdjuster],
};
