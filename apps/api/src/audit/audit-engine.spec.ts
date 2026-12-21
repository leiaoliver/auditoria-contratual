import { Test } from '@nestjs/testing';
import { money } from '../common/domain/money.js';
import type { ContractTerms, LpuEntry, TimelineEvent } from '../contracts/temporal-resolver.js';
import { AuditEngine } from './audit-engine.js';
import { limpezaCategory } from './categories/limpeza.category.js';
import { CATEGORY_PLUGINS, CategoryRulesRegistry } from './category-registry.js';
import type {
  AuditContext,
  AuditRule,
  CategoryPlugin,
  MeasurementFacts,
  MovementFacts,
} from './rules/audit-rule.js';

let seq = 0;
const id = (prefix: string) => `${prefix}-${++seq}`;

function lpu(itemCode: string, unitPrice: string, validFrom: string, amendmentNumber: number | null = null): LpuEntry {
  return { id: id('lpu'), sourceSeqId: BigInt(seq), itemCode, unitPrice: money(unitPrice), validFrom, validTo: null, amendmentNumber };
}

function approvedEvent(partial: Partial<TimelineEvent> & Pick<TimelineEvent, 'type'>): TimelineEvent {
  return { id: id('ev'), status: 'APPROVED', effectiveFrom: null, effectiveTo: null, amount: null, recordedAt: `2025-01-01T00:00:${String(++seq).padStart(2, '0')}Z`, ...partial };
}

function movement(partial: Partial<MovementFacts> & Pick<MovementFacts, 'docNumber' | 'issueDate' | 'amount'>): MovementFacts {
  const amount = money(partial.amount);
  return {
    id: id('mov'),
    idempotencyKey: id('key'),
    type: amount.isNegative() ? 'ESTORNO' : 'FATURA',
    quantity: money(1),
    unitPrice: amount.abs(),
    bulletinRef: null,
    measurementId: null,
    ...partial,
    amount,
  };
}

function measurement(
  bulletinId: string,
  itemCode: string,
  executionDate: string,
  quantity: string,
  billed: Array<Partial<MovementFacts> & Pick<MovementFacts, 'docNumber' | 'issueDate' | 'amount'>>,
  slaPct = '99',
): MeasurementFacts {
  const measurementId = id('med');
  return {
    id: measurementId,
    bulletinId,
    itemCode,
    executionDate,
    approvalDate: executionDate,
    quantity: money(quantity),
    slaPct: money(slaPct),
    movements: billed.map((b) => movement({ ...b, bulletinRef: bulletinId, measurementId })),
  };
}

function context(options: {
  category?: string;
  terms?: Partial<ContractTerms>;
  measurements?: MeasurementFacts[];
  extraMovements?: MovementFacts[];
  referenceDate?: string;
}): AuditContext {
  const measurements = options.measurements ?? [];
  return {
    contract: { id: 'c-1', code: 'CT-TEST', category: options.category ?? 'MANUT' },
    terms: {
      startDate: '2025-01-01',
      originalEndDate: '2025-12-31',
      initialCeiling: money('100000'),
      events: [],
      lpu: [],
      ...options.terms,
    },
    measurements,
    movements: [...measurements.flatMap((m) => m.movements), ...(options.extraMovements ?? [])],
    referenceDate: options.referenceDate ?? '2026-12-21',
    settings: { slaTarget: money('98'), bulletinToleranceDays: 30 },
  };
}

async function engineWith(plugins: CategoryPlugin[] = [limpezaCategory]): Promise<AuditEngine> {
  const moduleRef = await Test.createTestingModule({
    providers: [AuditEngine, CategoryRulesRegistry, { provide: CATEGORY_PLUGINS, useValue: plugins }],
  }).compile();
  return moduleRef.get(AuditEngine);
}

describe('AuditEngine', () => {
  let engine: AuditEngine;
  beforeAll(async () => {
    engine = await engineWith();
  });

  describe('reajuste retroativo de LPU (CT-001)', () => {
    const terms = { lpu: [lpu('MAN-01', '100', '2025-01-01'), lpu('MAN-01', '112.50', '2025-04-01', 1)] };

    it('cobra o preço novo antes do início do reajuste: exceção de +125,00', () => {
      const findings = engine.run(
        context({ terms, measurements: [measurement('B-001-01', 'MAN-01', '2025-03-15', '10', [{ docNumber: 'MIRO-1001', issueDate: '2025-04-25', amount: money('1125') }])] }),
      );
      expect(findings).toHaveLength(1);
      expect(findings[0]).toMatchObject({ ruleCode: 'BILLING_DIVERGENCE', severity: 'HIGH' });
      expect(findings[0].expected?.toFixed(2)).toBe('1000.00');
      expect(findings[0].difference?.toFixed(2)).toBe('125.00');
    });

    it('NF emitida antes do aditivo retroativo cobra o preço antigo: exceção de -125,00 a favor do fornecedor', () => {
      const [finding] = engine.run(
        context({ terms, measurements: [measurement('B-001-02', 'MAN-01', '2025-04-15', '10', [{ docNumber: 'MIRO-1002', issueDate: '2025-05-10', amount: money('1000') }])] }),
      );
      expect(finding.severity).toBe('LOW');
      expect(finding.difference?.toFixed(2)).toBe('-125.00');
    });

    it('dia anterior ao reajuste cobrado pelo preço antigo: sem exceção', () => {
      expect(
        engine.run(context({ terms, measurements: [measurement('B-001-03', 'MAN-01', '2025-03-31', '4', [{ docNumber: 'MIRO-1003', issueDate: '2025-04-10', amount: money('400') }])] })),
      ).toEqual([]);
    });

    it('a memória de cálculo mostra o preço resolvido e sua origem', () => {
      const [finding] = engine.run(
        context({ terms, measurements: [measurement('B-001-01', 'MAN-01', '2025-03-15', '10', [{ docNumber: 'MIRO-1001', issueDate: '2025-04-25', amount: money('1125') }])] }),
      );
      expect(finding.steps).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ label: 'Preço unitário vigente do item MAN-01', value: '100.0000' }),
          expect.objectContaining({ label: 'Valor medido', value: '1000.00' }),
          expect.objectContaining({ label: 'Faturado líquido', value: '1125.00' }),
        ]),
      );
    });
  });

  describe('vigência', () => {
    const terms = { lpu: [lpu('MAN-02', '80', '2025-01-01')] };

    it('prorrogação sem verba: execução dentro do prazo prorrogado é válida', () => {
      const extended = { ...terms, events: [approvedEvent({ type: 'PRORROGACAO', effectiveTo: '2026-06-30' })] };
      expect(
        engine.run(context({ terms: extended, measurements: [measurement('B-002-01', 'MAN-02', '2026-03-10', '5', [{ docNumber: 'MIRO-2001', issueDate: '2026-03-25', amount: money('400') }])] })),
      ).toEqual([]);
    });

    it('execução depois do fim prorrogado é exceção', () => {
      const extension = approvedEvent({ type: 'PRORROGACAO', effectiveTo: '2026-06-30' });
      const [finding] = engine.run(
        context({ terms: { ...terms, events: [extension] }, measurements: [measurement('B-002-02', 'MAN-02', '2026-07-01', '2', [{ docNumber: 'MIRO-2002', issueDate: '2026-07-10', amount: money('160') }])] }),
      );
      expect(finding).toMatchObject({ ruleCode: 'EXECUTION_OUTSIDE_TERM', severity: 'HIGH' });
      expect(finding.summary).toContain('depois do fim da vigência');
    });

    it('suspensão aprovada: só a execução dentro do período vira exceção', () => {
      const suspension = approvedEvent({ type: 'SUSPENSAO', effectiveFrom: '2025-05-01', effectiveTo: '2025-05-31' });
      const findings = engine.run(
        context({
          terms: { lpu: [lpu('LIM-01', '45', '2025-01-01')], events: [suspension] },
          measurements: [
            measurement('B-003-01', 'LIM-01', '2025-04-30', '20', [{ docNumber: 'MIRO-3001', issueDate: '2025-05-05', amount: money('900') }]),
            measurement('B-003-02', 'LIM-01', '2025-05-15', '20', [{ docNumber: 'MIRO-3002', issueDate: '2025-05-30', amount: money('900') }]),
            measurement('B-003-03', 'LIM-01', '2025-06-01', '20', [{ docNumber: 'MIRO-3003', issueDate: '2025-06-10', amount: money('900') }]),
          ],
        }),
      );
      expect(findings.map((f) => f.fingerprint)).toEqual(['EXECUTION_OUTSIDE_TERM:B-003-02']);
      expect(findings[0].contractEventId).toBe(suspension.id);
    });

    it('suspensão ainda pendente de revisão não gera exceção', () => {
      const pending = { ...approvedEvent({ type: 'SUSPENSAO', effectiveFrom: '2025-05-01', effectiveTo: '2025-05-31' }), status: 'PENDING_REVIEW' as const };
      expect(
        engine.run(context({ terms: { lpu: [lpu('LIM-01', '45', '2025-01-01')], events: [pending] }, measurements: [measurement('B-003-02', 'LIM-01', '2025-05-15', '20', [{ docNumber: 'MIRO-3002', issueDate: '2025-05-30', amount: money('900') }])] })),
      ).toEqual([]);
    });

    it('encerramento antecipado: residual até a data de corte é válido, depois é exceção', () => {
      const termination = approvedEvent({ type: 'ENCERRAMENTO', effectiveFrom: '2025-09-30' });
      const findings = engine.run(
        context({
          terms: { lpu: [lpu('MAN-01', '95', '2025-01-01')], events: [termination] },
          measurements: [
            measurement('B-004-01', 'MAN-01', '2025-09-30', '6', [{ docNumber: 'MIRO-4001', issueDate: '2025-10-15', amount: money('570') }]),
            measurement('B-004-02', 'MAN-01', '2025-10-01', '6', [{ docNumber: 'MIRO-4002', issueDate: '2025-10-20', amount: money('570') }]),
          ],
        }),
      );
      expect(findings.map((f) => f.fingerprint)).toEqual(['EXECUTION_OUTSIDE_TERM:B-004-02']);
      expect(findings[0].summary).toContain('data de corte');
    });
  });

  describe('estornos (CT-005)', () => {
    const terms = { lpu: [lpu('LIM-02', '50', '2025-01-01')] };

    it('fatura errada, estorno e refaturamento no mesmo documento: líquido correto, sem exceção', () => {
      expect(
        engine.run(
          context({
            category: 'LIMP',
            terms,
            measurements: [
              measurement('B-005-01', 'LIM-02', '2025-02-10', '10', [
                { docNumber: 'MIRO-5001', issueDate: '2025-02-20', amount: money('550') },
                { docNumber: 'MIRO-5001', issueDate: '2025-02-25', amount: money('-550'), type: 'ESTORNO' },
                { docNumber: 'MIRO-5001', issueDate: '2025-02-25', amount: money('500') },
              ]),
            ],
          }),
        ),
      ).toEqual([]);
    });

    it('estorno sem fatura no mesmo documento é exceção', () => {
      const [finding] = engine.run(
        context({ extraMovements: [movement({ docNumber: 'MIRO-5009', issueDate: '2025-04-01', amount: money('-50'), type: 'ESTORNO' })] }),
      );
      expect(finding).toMatchObject({ ruleCode: 'REVERSAL_WITHOUT_INVOICE', severity: 'MEDIUM' });
      expect(finding.charged?.toString()).toBe('-50');
    });
  });

  describe('fatura sem boletim (CT-006)', () => {
    const unlinked = movement({ docNumber: 'MIRO-6002', issueDate: '2025-07-01', amount: money('240'), quantity: money(2) });

    it('dentro do prazo de tolerância só aguarda o boletim', () => {
      expect(engine.run(context({ extraMovements: [unlinked], referenceDate: '2025-07-31' }))).toEqual([]);
    });

    it('vencido o prazo, vira exceção', () => {
      const [finding] = engine.run(context({ extraMovements: [unlinked], referenceDate: '2025-08-01' }));
      expect(finding).toMatchObject({ ruleCode: 'INVOICE_WITHOUT_BULLETIN', severity: 'MEDIUM' });
    });

    it('aponta medição candidata com a mesma quantidade ainda sem faturamento', () => {
      const pendingMeasurement = measurement('B-006-01', 'MAN-03', '2025-06-05', '3', []);
      const early = movement({ docNumber: 'MIRO-6001', issueDate: '2025-06-10', amount: money('360'), quantity: money(3) });
      const [finding] = engine.run(context({ measurements: [pendingMeasurement], extraMovements: [early] }));
      expect(finding.severity).toBe('LOW');
      expect(finding.summary).toContain('B-006-01');
    });
  });

  describe('teto (CT-008)', () => {
    it('aditivo de valor amplia o teto; a fatura que o ultrapassa vira exceção pelo excedente', () => {
      const findings = engine.run(
        context({
          terms: {
            initialCeiling: money('10000'),
            lpu: [lpu('MAN-01', '100', '2025-01-01')],
            events: [approvedEvent({ type: 'ADITIVO_VALOR', amount: money('2000') })],
          },
          measurements: [
            measurement('B-008-01', 'MAN-01', '2025-02-10', '60', [{ docNumber: 'MIRO-8001', issueDate: '2025-02-25', amount: money('6000') }]),
            measurement('B-008-02', 'MAN-01', '2025-05-10', '65', [{ docNumber: 'MIRO-8002', issueDate: '2025-05-25', amount: money('6500') }]),
          ],
        }),
      );
      expect(findings).toHaveLength(1);
      expect(findings[0]).toMatchObject({ ruleCode: 'CEILING_EXCEEDED' });
      expect(findings[0].expected?.toFixed(2)).toBe('12000.00');
      expect(findings[0].difference?.toFixed(2)).toBe('500.00');
    });
  });

  describe('categoria LIMP: deflator de SLA (CT-007)', () => {
    const terms = { lpu: [lpu('LIM-01', '40', '2025-01-01')] };

    it('SLA de 95% cobrado sem deflator: esperado = 4.000 x 95/98', () => {
      const [finding] = engine.run(
        context({ category: 'LIMP', terms, measurements: [measurement('B-007-01', 'LIM-01', '2025-03-10', '100', [{ docNumber: 'MIRO-7001', issueDate: '2025-03-25', amount: money('4000') }], '95')] }),
      );
      expect(finding.ruleCode).toBe('BILLING_DIVERGENCE');
      expect(finding.expected?.toFixed(2)).toBe('3877.55');
      expect(finding.difference?.toFixed(2)).toBe('122.45');
      expect(finding.steps).toEqual(expect.arrayContaining([expect.objectContaining({ label: 'Fator do deflator (SLA / meta)' })]));
    });

    it('SLA exatamente na meta não sofre deflator', () => {
      expect(
        engine.run(context({ category: 'LIMP', terms, measurements: [measurement('B-007-02', 'LIM-01', '2025-04-10', '100', [{ docNumber: 'MIRO-7002', issueDate: '2025-04-25', amount: money('4000') }], '98')] })),
      ).toEqual([]);
    });

    it('o deflator não se aplica a outras categorias', () => {
      expect(
        engine.run(context({ category: 'MANUT', terms, measurements: [measurement('B-X', 'LIM-01', '2025-03-10', '100', [{ docNumber: 'MIRO-X', issueDate: '2025-03-25', amount: money('4000') }], '50')] })),
      ).toEqual([]);
    });
  });

  it('nova categoria entra só com o seu plugin registrado, sem alterar o núcleo', async () => {
    const nightShiftRule: AuditRule = {
      code: 'VIGIL_MAX_QUANTITY',
      evaluate: (ctx) =>
        ctx.measurements
          .filter((m) => m.quantity.greaterThan(30))
          .map((m) => ({
            ruleCode: 'VIGIL_MAX_QUANTITY',
            severity: 'MEDIUM' as const,
            fingerprint: `VIGIL_MAX_QUANTITY:${m.bulletinId}`,
            summary: 'Quantidade acima do limite mensal da categoria.',
            competenceDate: m.executionDate,
            expected: null,
            charged: null,
            difference: null,
            steps: [],
            measurementId: m.id,
            invoiceMovementId: null,
            contractEventId: null,
          })),
    };
    const vigilancia: CategoryPlugin = { category: 'VIGIL', rules: [nightShiftRule] };
    const extended = await engineWith([limpezaCategory, vigilancia]);

    const findings = extended.run(
      context({ category: 'VIGIL', terms: { lpu: [lpu('VIG-01', '10', '2025-01-01')] }, measurements: [measurement('B-V', 'VIG-01', '2025-03-10', '31', [{ docNumber: 'MIRO-V', issueDate: '2025-03-25', amount: money('310') }])] }),
    );
    expect(findings.map((f) => f.ruleCode)).toEqual(['VIGIL_MAX_QUANTITY']);
  });

  it('registrar a mesma categoria duas vezes é erro de configuração', () => {
    expect(() => new CategoryRulesRegistry([limpezaCategory, limpezaCategory])).toThrow(/duas vezes/);
  });
});
