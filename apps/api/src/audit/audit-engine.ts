import { Injectable } from '@nestjs/common';
import { CategoryRulesRegistry } from './category-registry.js';
import type { AuditContext, AuditRule, Finding } from './rules/audit-rule.js';
import {
  BillingDivergenceRule,
  CeilingExceededRule,
  ExecutionOutsideTermRule,
  InvoiceWithoutBulletinRule,
  ReversalWithoutInvoiceRule,
} from './rules/base-rules.js';

/**
 * Motor de regras (Strategy). As regras gerais rodam para todo contrato; as da
 * categoria vêm do registro. O núcleo não conhece nenhuma categoria.
 */
@Injectable()
export class AuditEngine {
  private readonly baseRules: AuditRule[];

  constructor(private readonly registry: CategoryRulesRegistry) {
    this.baseRules = [
      new BillingDivergenceRule((context) => this.registry.adjustersFor(context.contract.category)),
      new ExecutionOutsideTermRule(),
      new CeilingExceededRule(),
      new InvoiceWithoutBulletinRule(),
      new ReversalWithoutInvoiceRule(),
    ];
  }

  run(context: AuditContext): Finding[] {
    const rules = [...this.baseRules, ...this.registry.rulesFor(context.contract.category)];
    return rules.flatMap((rule) => rule.evaluate(Object.freeze(context)));
  }
}
