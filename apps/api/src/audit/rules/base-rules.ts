import type { Decimal } from 'decimal.js';
import { addDays } from '../../common/domain/dates.js';
import { cents, formatMoney, money } from '../../common/domain/money.js';
import { resolveAt } from '../../contracts/temporal-resolver.js';
import type {
  AuditContext,
  AuditRule,
  CalculationStep,
  ExpectedValueAdjuster,
  Finding,
  MeasurementFacts,
} from './audit-rule.js';
import { expectedBilling } from './expected-billing.js';

const sum = (values: Decimal[]): Decimal => values.reduce((acc, v) => acc.plus(v), money(0));

function chargedFor(measurement: MeasurementFacts): Decimal {
  return sum(measurement.movements.map((m) => m.amount));
}

function chargedSteps(measurement: MeasurementFacts): CalculationStep[] {
  return measurement.movements.map((m) => ({
    label: `${m.type} ${m.docNumber} (${m.issueDate})`,
    value: formatMoney(m.amount),
    detail: `${m.quantity.toFixed()} x ${m.unitPrice.toFixed(4)}`,
  }));
}

/**
 * Faturado líquido (faturas menos estornos) de cada medição contra o valor
 * esperado. Só avalia medições executadas com o contrato ativo; as demais são
 * tratadas por ExecutionOutsideTermRule.
 */
export class BillingDivergenceRule implements AuditRule {
  readonly code = 'BILLING_DIVERGENCE';

  constructor(private readonly adjusters: (context: AuditContext) => readonly ExpectedValueAdjuster[]) {}

  evaluate(context: AuditContext): Finding[] {
    const findings: Finding[] = [];
    for (const measurement of context.measurements) {
      if (measurement.movements.length === 0) continue;
      const state = resolveAt(context.terms, measurement.executionDate);
      if (state.situation !== 'ACTIVE') continue;

      const { price, expected, steps } = expectedBilling(context, measurement, this.adjusters(context));
      const charged = chargedFor(measurement);
      steps.push(...chargedSteps(measurement), { label: 'Faturado líquido', value: formatMoney(charged) });

      if (!price || !expected) {
        findings.push(
          this.finding(measurement, 'HIGH', `Item ${measurement.itemCode} sem preço vigente na LPU em ${measurement.executionDate}.`, null, charged, steps, state.governingEventIds),
        );
        continue;
      }

      const difference = cents(charged.minus(expected));
      if (difference.isZero()) continue;
      steps.push({ label: 'Diferença (faturado - esperado)', value: formatMoney(difference) });
      const over = difference.isPositive();
      findings.push(
        this.finding(
          measurement,
          over ? 'HIGH' : 'LOW',
          over
            ? `Boletim ${measurement.bulletinId} faturado ${formatMoney(difference)} acima do valor esperado.`
            : `Boletim ${measurement.bulletinId} faturado ${formatMoney(difference.abs())} abaixo do valor esperado.`,
          cents(expected),
          charged,
          steps,
          state.governingEventIds,
          difference,
        ),
      );
    }
    return findings;
  }

  private finding(
    measurement: MeasurementFacts,
    severity: Finding['severity'],
    summary: string,
    expected: Decimal | null,
    charged: Decimal,
    steps: CalculationStep[],
    governing: string[],
    difference: Decimal | null = null,
  ): Finding {
    return {
      ruleCode: this.code,
      severity,
      fingerprint: `${this.code}:${measurement.bulletinId}`,
      summary,
      competenceDate: measurement.executionDate,
      expected,
      charged,
      difference,
      steps,
      measurementId: measurement.id,
      invoiceMovementId: null,
      contractEventId: governing[0] ?? null,
    };
  }
}

/** Serviço executado fora da vigência, durante suspensão ou depois da data de corte. */
export class ExecutionOutsideTermRule implements AuditRule {
  readonly code = 'EXECUTION_OUTSIDE_TERM';

  evaluate(context: AuditContext): Finding[] {
    const findings: Finding[] = [];
    for (const measurement of context.measurements) {
      const state = resolveAt(context.terms, measurement.executionDate);
      if (state.situation === 'ACTIVE') continue;

      const charged = chargedFor(measurement);
      const steps: CalculationStep[] = [
        { label: 'Competência (data de execução)', value: measurement.executionDate },
        { label: 'Vigência', value: `${state.termStart} a ${state.termEnd}` },
      ];
      if (state.cutoffDate) steps.push({ label: 'Data de corte do encerramento', value: state.cutoffDate });
      steps.push({ label: 'Situação do contrato na competência', value: state.situation });
      steps.push(...chargedSteps(measurement), { label: 'Faturado líquido', value: formatMoney(charged) });

      const reason = {
        NOT_STARTED: 'antes do início da vigência',
        EXPIRED: 'depois do fim da vigência',
        SUSPENDED: 'durante a suspensão do contrato',
        TERMINATED: 'depois da data de corte do encerramento',
      }[state.situation];

      findings.push({
        ruleCode: this.code,
        severity: charged.isZero() ? 'MEDIUM' : 'HIGH',
        fingerprint: `${this.code}:${measurement.bulletinId}`,
        summary: `Boletim ${measurement.bulletinId} executado em ${measurement.executionDate}, ${reason}.`,
        competenceDate: measurement.executionDate,
        expected: money(0),
        charged,
        difference: charged,
        steps,
        measurementId: measurement.id,
        invoiceMovementId: null,
        contractEventId: state.governingEventIds.at(-1) ?? null,
      });
    }
    return findings;
  }
}

/** Faturamento acumulado acima do teto (inicial + aditivos de valor aprovados). */
export class CeilingExceededRule implements AuditRule {
  readonly code = 'CEILING_EXCEEDED';

  evaluate(context: AuditContext): Finding[] {
    const findings: Finding[] = [];
    const ordered = [...context.movements].sort(
      (a, b) => a.issueDate.localeCompare(b.issueDate) || a.idempotencyKey.localeCompare(b.idempotencyKey),
    );

    let consumed = money(0);
    for (const movement of ordered) {
      const before = consumed;
      consumed = consumed.plus(movement.amount);
      if (movement.type !== 'FATURA') continue;

      const state = resolveAt(context.terms, movement.issueDate);
      if (!consumed.greaterThan(state.ceiling)) continue;

      const overflow = Decimal_min(movement.amount, consumed.minus(state.ceiling));
      findings.push({
        ruleCode: this.code,
        severity: 'HIGH',
        fingerprint: `${this.code}:${movement.idempotencyKey}`,
        summary: `Fatura ${movement.docNumber} ultrapassa o teto do contrato em ${formatMoney(overflow)}.`,
        competenceDate: movement.issueDate,
        expected: state.ceiling,
        charged: consumed,
        difference: overflow,
        steps: [
          { label: 'Teto vigente (inicial + aditivos de valor)', value: formatMoney(state.ceiling) },
          { label: 'Consumido antes desta fatura', value: formatMoney(before) },
          { label: `FATURA ${movement.docNumber} (${movement.issueDate})`, value: formatMoney(movement.amount) },
          { label: 'Consumido após esta fatura', value: formatMoney(consumed) },
          { label: 'Excedente', value: formatMoney(overflow) },
        ],
        measurementId: movement.measurementId,
        invoiceMovementId: movement.id,
        contractEventId: state.governingEventIds.at(-1) ?? null,
      });
    }
    return findings;
  }
}

function Decimal_min(a: Decimal, b: Decimal): Decimal {
  return a.lessThan(b) ? a : b;
}

/**
 * Fatura sem boletim. O PDF admite que o faturamento preceda o boletim, então
 * a fatura aguarda o prazo de tolerância antes de virar exceção.
 */
export class InvoiceWithoutBulletinRule implements AuditRule {
  readonly code = 'INVOICE_WITHOUT_BULLETIN';

  evaluate(context: AuditContext): Finding[] {
    const linked = new Set(context.movements.map((m) => m.measurementId).filter(Boolean));
    const findings: Finding[] = [];

    for (const movement of context.movements) {
      if (movement.type !== 'FATURA' || movement.measurementId !== null) continue;

      const deadline = addDays(movement.issueDate, context.settings.bulletinToleranceDays);
      if (context.referenceDate <= deadline) continue;

      // A fatura não tem item de serviço; o melhor indício é uma medição sem
      // faturamento com a mesma quantidade.
      const candidate = context.measurements.find(
        (m) => !linked.has(m.id) && m.quantity.equals(movement.quantity.abs()),
      );

      const steps: CalculationStep[] = [
        { label: `FATURA ${movement.docNumber} (${movement.issueDate})`, value: formatMoney(movement.amount) },
        { label: 'Boletim referenciado', value: movement.bulletinRef ?? 'nenhum' },
        {
          label: 'Prazo de tolerância',
          value: `${context.settings.bulletinToleranceDays} dias`,
          detail: `vencido em ${deadline}`,
        },
        {
          label: 'Medição candidata',
          value: candidate ? candidate.bulletinId : 'nenhuma',
          detail: candidate ? `mesma quantidade (${candidate.quantity.toFixed()}), ainda sem faturamento` : undefined,
        },
      ];

      findings.push({
        ruleCode: this.code,
        severity: candidate ? 'LOW' : 'MEDIUM',
        fingerprint: `${this.code}:${movement.idempotencyKey}`,
        summary: candidate
          ? `Fatura ${movement.docNumber} sem boletim; possível correspondência com ${candidate.bulletinId}.`
          : `Fatura ${movement.docNumber} sem boletim correspondente após ${context.settings.bulletinToleranceDays} dias.`,
        competenceDate: movement.issueDate,
        expected: null,
        charged: movement.amount,
        difference: null,
        steps,
        measurementId: candidate?.id ?? null,
        invoiceMovementId: movement.id,
        contractEventId: null,
      });
    }
    return findings;
  }
}

/** Estorno sem fatura no mesmo documento. */
export class ReversalWithoutInvoiceRule implements AuditRule {
  readonly code = 'REVERSAL_WITHOUT_INVOICE';

  evaluate(context: AuditContext): Finding[] {
    const invoicedDocs = new Set(context.movements.filter((m) => m.type === 'FATURA').map((m) => m.docNumber));
    return context.movements
      .filter((m) => m.type === 'ESTORNO' && !invoicedDocs.has(m.docNumber))
      .map((movement) => ({
        ruleCode: this.code,
        severity: 'MEDIUM' as const,
        fingerprint: `${this.code}:${movement.idempotencyKey}`,
        summary: `Estorno ${movement.docNumber} sem fatura correspondente no mesmo documento.`,
        competenceDate: movement.issueDate,
        expected: money(0),
        charged: movement.amount,
        difference: movement.amount,
        steps: [
          { label: `ESTORNO ${movement.docNumber} (${movement.issueDate})`, value: formatMoney(movement.amount) },
          { label: `Faturas no documento ${movement.docNumber}`, value: 'nenhuma' },
        ],
        measurementId: movement.measurementId,
        invoiceMovementId: movement.id,
        contractEventId: null,
      }));
  }
}
