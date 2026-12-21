/**
 * Linhas das tabelas de origem (schema `source`). As datas são lidas com cast
 * para texto no SQL ('YYYY-MM-DD'): o driver pg converteria `date` para meia-noite
 * local, o que desloca o dia em fusos negativos.
 */

export interface DecimalLike {
  toString(): string;
}

export interface ContractRow {
  cd_contrato: string;
  cd_categoria: string;
  cd_regional: string;
  dt_inicio_orig: string;
  dt_fim_orig: string;
  dt_prorrogacao_fim: string | null;
  vl_teto_inicial: DecimalLike;
  vl_aditivo_1: DecimalLike | null;
  vl_aditivo_2: DecimalLike | null;
  vl_saldo_calculado: DecimalLike | null;
  ds_obs_juridica: string | null;
}

export interface LpuRow {
  id_seq: bigint;
  cd_contrato: string;
  cd_item_servico: string;
  vl_unitario: DecimalLike;
  dt_inicio_vigencia: string;
  dt_fim_vigencia: string | null;
  nr_aditivo_origem: number | null;
}

export interface MeasurementRow {
  id_boletim: string;
  cd_contrato: string;
  cd_item_servico: string;
  dt_execucao_servico: string;
  dt_aprovacao_campo: string | null;
  qtd_medida: DecimalLike;
  pct_sla_atingido: DecimalLike | null;
}

export interface InvoiceRow {
  nr_doc_miro: string;
  cd_contrato: string;
  id_boletim_ref: string | null;
  tp_movimento: 'FATURA' | 'ESTORNO';
  dt_emissao_nf: string;
  qtd_faturada: DecimalLike;
  vl_unitario_cobrado: DecimalLike;
  vl_total_movimento: DecimalLike;
}

export interface AttachmentRow {
  id_anexo: bigint;
  cd_contrato: string;
  tp_documento: string;
  nm_arquivo: string;
  dt_upload: string; // timestamp sem fuso, em texto
  conteudo_extraido_txt: string | null;
}
