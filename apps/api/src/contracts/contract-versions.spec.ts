import { money } from '../common/domain/money.js';
import { buildVersions, versionAt } from './contract-versions.js';
import type { ContractTerms } from './temporal-resolver.js';

const terms: ContractTerms = {
  startDate: '2025-01-01',
  originalEndDate: '2025-12-31',
  initialCeiling: money('100000'),
  events: [
    { id: 'susp', type: 'SUSPENSAO', status: 'APPROVED', effectiveFrom: '2025-05-01', effectiveTo: '2025-05-31', amount: null, recordedAt: '1' },
    { id: 'pend', type: 'ENCERRAMENTO', status: 'PENDING_REVIEW', effectiveFrom: '2025-09-30', effectiveTo: null, amount: null, recordedAt: '2' },
  ],
  lpu: [
    { id: 'p1', sourceSeqId: 1n, itemCode: 'MAN-01', unitPrice: money('100'), validFrom: '2025-01-01', validTo: null, amendmentNumber: null },
    { id: 'p2', sourceSeqId: 2n, itemCode: 'MAN-01', unitPrice: money('112.5'), validFrom: '2025-04-01', validTo: null, amendmentNumber: 1 },
  ],
};

describe('buildVersions', () => {
  const versions = buildVersions(terms);

  it('cria uma versão a cada mudança de preço, suspensão e fim de vigência', () => {
    expect(versions.map((v) => [v.from, v.to, v.situation])).toEqual([
      ['2025-01-01', '2025-03-31', 'ACTIVE'],
      ['2025-04-01', '2025-04-30', 'ACTIVE'],
      ['2025-05-01', '2025-05-31', 'SUSPENDED'],
      ['2025-06-01', '2025-12-31', 'ACTIVE'],
      ['2026-01-01', null, 'EXPIRED'],
    ]);
  });

  it('evento pendente não cria versão', () => {
    expect(versions.some((v) => v.situation === 'TERMINATED')).toBe(false);
  });

  it('acha a versão vigente na competência', () => {
    expect(versionAt(versions, '2025-04-15')?.prices).toEqual([{ itemCode: 'MAN-01', unitPrice: '112.5000', amendmentNumber: 1 }]);
    expect(versionAt(versions, '2024-12-31')).toBeNull();
  });
});
