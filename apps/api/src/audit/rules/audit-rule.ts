import type { Decimal } from 'decimal.js';
import type { IsoDate } from '../../common/domain/dates.js';
import type { ContractTerms } from '../../contracts/temporal-resolver.js';

/** Contrato de extensão do motor: regras e plugins de categoria dependem só destes tipos. */

export interface MovementFacts {
  id: string;
  idempotencyKey: string;
  docNumber: string;
  type: 'FATURA' | 'ESTORNO';
  issueDate: IsoDate;
  quantity: Decimal;
  unitPrice: Decimal;
  /** Com sinal: negativo no ESTORNO. */
  amount: Decimal;
  bulletinRef: string | null;
  measurementId: string | null;
}

export interface MeasurementFacts {
  id: string;
  bulletinId: string;
  itemCode: string;
  executionDate: IsoDate;
  approvalDate: IsoDate | null;
  quantity: Decimal;
  slaPct: Decimal | null;
  movements: readonly MovementFacts[];
}

export interface AuditSettings {
  /** Meta de SLA (98%, pelo PDF). */
  slaTarget: Decimal;
  /** Dias que uma fatura sem boletim aguarda antes de virar exceção. */
  bulletinToleranceDays: number;
}

/** Contexto imutável recebido por todas as regras. */
export interface AuditContext {
  readonly contract: { readonly id: string; readonly code: string; readonly category: string };
  readonly terms: ContractTerms;
  readonly measurements: readonly MeasurementFacts[];
  readonly movements: readonly MovementFacts[];
  /** Data da auditoria: só a tolerância de fatura sem boletim depende dela. */
  readonly referenceDate: IsoDate;
  readonly settings: AuditSettings;
}

export interface CalculationStep {
  label: string;
  value: string;
  detail?: string;
}

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH';

export interface Finding {
  ruleCode: string;
  severity: Severity;
  /** Regra + alvo: reauditar atualiza a mesma exceção em vez de duplicar. */
  fingerprint: string;
  summary: string;
  competenceDate: IsoDate | null;
  expected: Decimal | null;
  charged: Decimal | null;
  difference: Decimal | null;
  /** Memória de cálculo: os passos que levaram ao resultado. */
  steps: CalculationStep[];
  measurementId: string | null;
  invoiceMovementId: string | null;
  /** Evento contratual que fundamenta a exceção. */
  contractEventId: string | null;
}

export interface AuditRule {
  readonly code: string;
  evaluate(context: AuditContext): Finding[];
}

/** Etapa do pipeline do valor esperado de uma medição (ex.: deflator de SLA). */
export interface ExpectedValueAdjuster {
  readonly code: string;
  adjust(input: {
    context: AuditContext;
    measurement: MeasurementFacts;
    expected: Decimal;
    steps: CalculationStep[];
  }): Decimal;
}

/** Tudo o que uma categoria acrescenta ao núcleo. */
export interface CategoryPlugin {
  readonly category: string;
  readonly adjusters?: readonly ExpectedValueAdjuster[];
  readonly rules?: readonly AuditRule[];
}
