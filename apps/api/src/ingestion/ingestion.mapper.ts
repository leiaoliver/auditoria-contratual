import { createHash } from 'node:crypto';
import { Decimal } from 'decimal.js';
import { parseBrDate, type IsoDate } from '../common/domain/dates.js';
import { money } from '../common/domain/money.js';
import type { ContractRow, DecimalLike, InvoiceRow } from './source-rows.js';

/** Funções puras da ingestão: normalização, hash, diferença entre snapshots e chaves. */

const decimalText = (value: DecimalLike | null): string | null =>
  value === null ? null : money(value).toFixed();

export function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** Linha de contrato com datas em ISO e valores em texto canônico. */
export interface NormalizedContract {
  code: string;
  category: string;
  regional: string;
  startDate: IsoDate;
  originalEndDate: IsoDate;
  extendedEndDate: IsoDate | null;
  initialCeiling: string;
  addendum1: string | null;
  addendum2: string | null;
  initialBalance: string | null;
  legalNotes: string | null;
}

export function normalizeContract(row: ContractRow): NormalizedContract {
  return {
    code: row.cd_contrato,
    category: row.cd_categoria,
    regional: row.cd_regional,
    startDate: parseBrDate(row.dt_inicio_orig),
    originalEndDate: parseBrDate(row.dt_fim_orig),
    extendedEndDate: row.dt_prorrogacao_fim ? parseBrDate(row.dt_prorrogacao_fim) : null,
    initialCeiling: decimalText(row.vl_teto_inicial)!,
    addendum1: decimalText(row.vl_aditivo_1),
    addendum2: decimalText(row.vl_aditivo_2),
    initialBalance: decimalText(row.vl_saldo_calculado),
    legalNotes: row.ds_obs_juridica,
  };
}

/** Hash estável: a ordem das chaves é fixa, então a mesma linha gera sempre o mesmo hash. */
export function contractRowHash(contract: NormalizedContract): string {
  return sha256(JSON.stringify(contract));
}

export interface DerivedEvent {
  type: 'PRORROGACAO' | 'ADITIVO_VALOR';
  effectiveTo: IsoDate | null;
  amount: string | null;
  details: Record<string, unknown>;
}

/**
 * Eventos implícitos na mudança entre dois snapshots da linha do contrato.
 * A origem sobrescreve dt_prorrogacao_fim e os aditivos; comparar com a versão
 * anterior recupera o que mudou. Para aditivos de valor, o evento carrega a
 * variação, de modo que a soma dos eventos é sempre igual ao valor atual.
 */
export function diffContract(previous: NormalizedContract | null, current: NormalizedContract): DerivedEvent[] {
  const events: DerivedEvent[] = [];

  if (current.extendedEndDate && current.extendedEndDate !== previous?.extendedEndDate) {
    events.push({
      type: 'PRORROGACAO',
      effectiveTo: current.extendedEndDate,
      amount: null,
      details: { previousEndDate: previous?.extendedEndDate ?? current.originalEndDate },
    });
  }

  for (const slot of [1, 2] as const) {
    const key = slot === 1 ? 'addendum1' : 'addendum2';
    const before = new Decimal(previous?.[key] ?? 0);
    const after = new Decimal(current[key] ?? 0);
    if (!after.equals(before)) {
      events.push({
        type: 'ADITIVO_VALOR',
        effectiveTo: null,
        amount: after.minus(before).toFixed(),
        details: { column: `vl_aditivo_${slot}`, previousValue: before.toFixed(), currentValue: after.toFixed() },
      });
    }
  }

  return events;
}

/**
 * Chaves de idempotência das faturas. A origem não tem chave por linha e
 * aceita linhas idênticas legítimas (ex.: duas parcelas iguais), então a chave
 * é o hash da linha + o ordinal entre linhas idênticas.
 */
export function invoiceKeys(rows: InvoiceRow[]): Array<{ row: InvoiceRow; key: string }> {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const hash = sha256(
      JSON.stringify([
        row.nr_doc_miro,
        row.cd_contrato,
        row.id_boletim_ref,
        row.tp_movimento,
        row.dt_emissao_nf,
        money(row.qtd_faturada).toFixed(),
        money(row.vl_unitario_cobrado).toFixed(),
        money(row.vl_total_movimento).toFixed(),
      ]),
    );
    const ordinal = seen.get(hash) ?? 0;
    seen.set(hash, ordinal + 1);
    return { row, key: `${hash}:${ordinal}` };
  });
}

/** ESTORNO chega positivo na origem e é gravado negativo. */
export function signedAmount(type: InvoiceRow['tp_movimento'], value: DecimalLike): Decimal {
  const absolute = money(value).abs();
  return type === 'ESTORNO' ? absolute.negated() : absolute;
}
