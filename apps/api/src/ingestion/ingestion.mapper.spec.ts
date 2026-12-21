import {
  contractRowHash,
  diffContract,
  invoiceKeys,
  normalizeContract,
  signedAmount,
} from './ingestion.mapper.js';
import type { ContractRow, InvoiceRow } from './source-rows.js';

const contractRow = (partial: Partial<ContractRow> = {}): ContractRow => ({
  cd_contrato: 'CT-002',
  cd_categoria: 'MANUT',
  cd_regional: 'SUL',
  dt_inicio_orig: '01/01/2025',
  dt_fim_orig: '31/12/2025',
  dt_prorrogacao_fim: null,
  vl_teto_inicial: '50000.00',
  vl_aditivo_1: null,
  vl_aditivo_2: null,
  vl_saldo_calculado: '50000.00',
  ds_obs_juridica: null,
  ...partial,
});

const invoice = (partial: Partial<InvoiceRow> = {}): InvoiceRow => ({
  nr_doc_miro: 'MIRO-5002',
  cd_contrato: 'CT-005',
  id_boletim_ref: 'B-005-02',
  tp_movimento: 'FATURA',
  dt_emissao_nf: '2025-03-20',
  qtd_faturada: '5.0000',
  vl_unitario_cobrado: '50.0000',
  vl_total_movimento: '250.00',
  ...partial,
});

describe('normalizeContract', () => {
  it('converte datas DD/MM/YYYY e valores para texto canônico', () => {
    const contract = normalizeContract(contractRow({ dt_prorrogacao_fim: '30/06/2026' }));
    expect(contract).toMatchObject({
      startDate: '2025-01-01',
      originalEndDate: '2025-12-31',
      extendedEndDate: '2026-06-30',
      initialCeiling: '50000',
    });
  });

  it('a mesma linha gera o mesmo hash; qualquer mudança gera outro', () => {
    const a = contractRowHash(normalizeContract(contractRow()));
    expect(contractRowHash(normalizeContract(contractRow()))).toBe(a);
    expect(contractRowHash(normalizeContract(contractRow({ dt_prorrogacao_fim: '30/06/2026' })))).not.toBe(a);
  });
});

describe('diffContract', () => {
  it('primeiro snapshot sem prorrogação nem aditivo não gera evento', () => {
    expect(diffContract(null, normalizeContract(contractRow()))).toEqual([]);
  });

  it('prorrogação presente no primeiro snapshot vira evento', () => {
    const events = diffContract(null, normalizeContract(contractRow({ dt_prorrogacao_fim: '30/06/2026' })));
    expect(events).toEqual([
      expect.objectContaining({ type: 'PRORROGACAO', effectiveTo: '2026-06-30', amount: null }),
    ]);
  });

  it('duas prorrogações seguidas geram dois eventos, mesmo com a origem sobrescrevendo a coluna', () => {
    const v1 = normalizeContract(contractRow());
    const v2 = normalizeContract(contractRow({ dt_prorrogacao_fim: '31/03/2026' }));
    const v3 = normalizeContract(contractRow({ dt_prorrogacao_fim: '30/06/2026' }));

    const events = [...diffContract(v1, v2), ...diffContract(v2, v3)];
    expect(events.map((e) => e.effectiveTo)).toEqual(['2026-03-31', '2026-06-30']);
    expect(events[1].details).toEqual({ previousEndDate: '2026-03-31' });
  });

  it('snapshot igual ao anterior não gera evento', () => {
    const v = normalizeContract(contractRow({ dt_prorrogacao_fim: '30/06/2026', vl_aditivo_1: '2000' }));
    expect(diffContract(v, v)).toEqual([]);
  });

  it('aditivo de valor gera evento com a variação, inclusive em correção da coluna', () => {
    const v1 = normalizeContract(contractRow());
    const v2 = normalizeContract(contractRow({ vl_aditivo_1: '2000.00' }));
    const v3 = normalizeContract(contractRow({ vl_aditivo_1: '1500.00' }));

    expect(diffContract(v1, v2)).toEqual([expect.objectContaining({ type: 'ADITIVO_VALOR', amount: '2000' })]);
    expect(diffContract(v2, v3)).toEqual([expect.objectContaining({ type: 'ADITIVO_VALOR', amount: '-500' })]);
  });
});

describe('invoiceKeys', () => {
  it('linhas idênticas legítimas recebem chaves diferentes pelo ordinal', () => {
    const keys = invoiceKeys([invoice(), invoice()]).map((k) => k.key);
    expect(keys[0]).not.toBe(keys[1]);
    expect(keys[0].endsWith(':0')).toBe(true);
    expect(keys[1].endsWith(':1')).toBe(true);
  });

  it('a mesma leitura gera as mesmas chaves (ingestão idempotente)', () => {
    const rows = [invoice(), invoice({ tp_movimento: 'ESTORNO' }), invoice()];
    expect(invoiceKeys(rows).map((k) => k.key)).toEqual(invoiceKeys(rows).map((k) => k.key));
  });

  it('vários lançamentos sob o mesmo nr_doc_miro são distintos', () => {
    const keys = invoiceKeys([
      invoice({ vl_unitario_cobrado: '55', vl_total_movimento: '550' }),
      invoice({ tp_movimento: 'ESTORNO', vl_unitario_cobrado: '55', vl_total_movimento: '550' }),
    ]).map((k) => k.key);
    expect(new Set(keys).size).toBe(2);
  });
});

describe('signedAmount', () => {
  it('ESTORNO positivo na origem é gravado negativo', () => {
    expect(signedAmount('ESTORNO', '550.00').toString()).toBe('-550');
    expect(signedAmount('FATURA', '550.00').toString()).toBe('550');
  });
});
