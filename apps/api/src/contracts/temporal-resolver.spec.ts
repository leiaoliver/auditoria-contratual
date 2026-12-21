import { money } from '../common/domain/money.js';
import {
  resolveAt,
  resolvePrice,
  type ContractTerms,
  type LpuEntry,
  type TimelineEvent,
} from './temporal-resolver.js';

let seq = 0;
function event(partial: Partial<TimelineEvent> & Pick<TimelineEvent, 'type'>): TimelineEvent {
  seq += 1;
  return {
    id: `ev-${seq}`,
    status: 'APPROVED',
    effectiveFrom: null,
    effectiveTo: null,
    amount: null,
    recordedAt: `2025-01-01T00:00:${String(seq).padStart(2, '0')}Z`,
    ...partial,
  };
}

function lpu(partial: Partial<LpuEntry> & Pick<LpuEntry, 'validFrom'>): LpuEntry {
  seq += 1;
  return {
    id: `lpu-${seq}`,
    sourceSeqId: BigInt(seq),
    itemCode: 'MAN-01',
    unitPrice: money('100'),
    validTo: null,
    amendmentNumber: null,
    ...partial,
  };
}

function terms(partial: Partial<ContractTerms> = {}): ContractTerms {
  return {
    startDate: '2025-01-01',
    originalEndDate: '2025-12-31',
    initialCeiling: money('100000'),
    events: [],
    lpu: [],
    ...partial,
  };
}

describe('resolveAt: vigência', () => {
  it('antes do início, dentro e depois do fim original', () => {
    const t = terms();
    expect(resolveAt(t, '2024-12-31').situation).toBe('NOT_STARTED');
    expect(resolveAt(t, '2025-01-01').situation).toBe('ACTIVE');
    expect(resolveAt(t, '2025-12-31').situation).toBe('ACTIVE');
    expect(resolveAt(t, '2026-01-01').situation).toBe('EXPIRED');
  });

  it('prorrogação sem verba estende o prazo e não altera o teto', () => {
    const extension = event({ type: 'PRORROGACAO', effectiveTo: '2026-06-30' });
    const t = terms({ events: [extension] });

    const inside = resolveAt(t, '2026-06-30');
    expect(inside.situation).toBe('ACTIVE');
    expect(inside.termEnd).toBe('2026-06-30');
    expect(inside.ceiling.toString()).toBe('100000');
    expect(inside.governingEventIds).toContain(extension.id);

    expect(resolveAt(t, '2026-07-01').situation).toBe('EXPIRED');
  });

  it('duas prorrogações: vale a mais recente', () => {
    const t = terms({
      events: [
        event({ type: 'PRORROGACAO', effectiveTo: '2026-03-31' }),
        event({ type: 'PRORROGACAO', effectiveTo: '2026-06-30' }),
      ],
    });
    expect(resolveAt(t, '2026-05-15').situation).toBe('ACTIVE');
  });

  it('ignora eventos que não estão aprovados', () => {
    const t = terms({
      events: [
        event({ type: 'PRORROGACAO', effectiveTo: '2026-06-30', status: 'PENDING_REVIEW' }),
        event({ type: 'SUSPENSAO', effectiveFrom: '2025-05-01', effectiveTo: '2025-05-31', status: 'REJECTED' }),
      ],
    });
    expect(resolveAt(t, '2026-01-15').situation).toBe('EXPIRED');
    expect(resolveAt(t, '2025-05-15').situation).toBe('ACTIVE');
  });
});

describe('resolveAt: suspensão', () => {
  const suspension = event({ type: 'SUSPENSAO', effectiveFrom: '2025-05-01', effectiveTo: '2025-05-31' });
  const t = terms({ events: [suspension] });

  it.each([
    ['2025-04-30', 'ACTIVE'],
    ['2025-05-01', 'SUSPENDED'],
    ['2025-05-31', 'SUSPENDED'],
    ['2025-06-01', 'ACTIVE'],
  ])('em %s está %s', (date, situation) => {
    expect(resolveAt(t, date).situation).toBe(situation);
  });

  it('aponta a suspensão como evento que fundamenta o estado', () => {
    expect(resolveAt(t, '2025-05-15').governingEventIds).toEqual([suspension.id]);
  });
});

describe('resolveAt: encerramento antecipado', () => {
  const termination = event({ type: 'ENCERRAMENTO', effectiveFrom: '2025-09-30' });
  const t = terms({ events: [termination] });

  it('execução até a data de corte continua válida (residual)', () => {
    expect(resolveAt(t, '2025-09-29').situation).toBe('ACTIVE');
    expect(resolveAt(t, '2025-09-30').situation).toBe('ACTIVE');
    expect(resolveAt(t, '2025-09-30').cutoffDate).toBe('2025-09-30');
  });

  it('execução depois do corte é de contrato encerrado', () => {
    const state = resolveAt(t, '2025-10-01');
    expect(state.situation).toBe('TERMINATED');
    expect(state.governingEventIds).toContain(termination.id);
  });
});

describe('resolveAt: teto', () => {
  it('soma aditivos de valor aprovados em vigor na data', () => {
    const t = terms({
      initialCeiling: money('10000'),
      events: [
        event({ type: 'ADITIVO_VALOR', amount: money('2000') }),
        event({ type: 'ADITIVO_VALOR', amount: money('500'), effectiveFrom: '2025-07-01' }),
        event({ type: 'ADITIVO_VALOR', amount: money('9999'), status: 'PENDING_REVIEW' }),
      ],
    });
    expect(resolveAt(t, '2025-06-30').ceiling.toString()).toBe('12000');
    expect(resolveAt(t, '2025-07-01').ceiling.toString()).toBe('12500');
  });
});

describe('resolvePrice', () => {
  it('preço original com fim NULL substituído por aditivo: vence o aditivo a partir do seu início', () => {
    const original = lpu({ validFrom: '2025-01-01', unitPrice: money('100') });
    const adjustment = lpu({ validFrom: '2025-04-01', unitPrice: money('112.5'), amendmentNumber: 1 });
    const t = terms({ lpu: [original, adjustment] });

    expect(resolvePrice(t, 'MAN-01', '2025-03-31')?.unitPrice.toString()).toBe('100');
    expect(resolvePrice(t, 'MAN-01', '2025-04-01')?.unitPrice.toString()).toBe('112.5');
    expect(resolvePrice(t, 'MAN-01', '2025-04-02')?.lpuId).toBe(adjustment.id);
  });

  it('aditivo retroativo registrado depois vale pela data de competência, não pela de registro', () => {
    // Registrado por último (maior id_seq), mas com início anterior a um aditivo já existente.
    const t = terms({
      lpu: [
        lpu({ validFrom: '2025-01-01', unitPrice: money('100') }),
        lpu({ validFrom: '2025-06-01', unitPrice: money('120'), amendmentNumber: 1 }),
        lpu({ validFrom: '2025-04-01', unitPrice: money('115'), amendmentNumber: 2 }),
      ],
    });
    expect(resolvePrice(t, 'MAN-01', '2025-03-31')?.unitPrice.toString()).toBe('100');
    expect(resolvePrice(t, 'MAN-01', '2025-04-01')?.unitPrice.toString()).toBe('115');
    expect(resolvePrice(t, 'MAN-01', '2025-07-01')?.unitPrice.toString()).toBe('115');
  });

  it('empate de aditivo: vence o início mais recente', () => {
    const t = terms({
      lpu: [
        lpu({ validFrom: '2025-01-01', unitPrice: money('90'), amendmentNumber: 1 }),
        lpu({ validFrom: '2025-02-01', unitPrice: money('95'), amendmentNumber: 1 }),
      ],
    });
    expect(resolvePrice(t, 'MAN-01', '2025-03-01')?.unitPrice.toString()).toBe('95');
  });

  it('respeita o fim de vigência quando informado', () => {
    const t = terms({ lpu: [lpu({ validFrom: '2025-01-01', validTo: '2025-03-31' })] });
    expect(resolvePrice(t, 'MAN-01', '2025-03-31')).not.toBeNull();
    expect(resolvePrice(t, 'MAN-01', '2025-04-01')).toBeNull();
  });

  it('item sem preço na LPU devolve null', () => {
    expect(resolvePrice(terms(), 'XYZ', '2025-01-01')).toBeNull();
  });
});
