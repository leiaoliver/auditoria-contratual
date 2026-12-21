-- Simulação local das 5 tabelas de origem (ERP/SAP, Medição de Campo e GED),
-- com as colunas do PDF do desafio. São somente leitura para a aplicação:
-- a ingestão só faz SELECT aqui e grava no schema `core`.
--
-- Fiel às características descritas no PDF:
-- - tb_contratos_mestre guarda datas como texto 'DD/MM/YYYY';
-- - tb_itens_lpu_origem não tem chave estrangeira para o contrato;
-- - tb_faturas_sap não tem chave primária: o mesmo nr_doc_miro tem vários
--   lançamentos, e id_boletim_ref pode ser NULL;
-- - ESTORNO é registrado em valor absoluto (positivo).

CREATE SCHEMA IF NOT EXISTS source;

CREATE TABLE IF NOT EXISTS source.tb_contratos_mestre (
  cd_contrato         VARCHAR(20)   PRIMARY KEY,
  cd_categoria        VARCHAR(20)   NOT NULL,
  cd_regional         VARCHAR(20)   NOT NULL,
  dt_inicio_orig      VARCHAR(10)   NOT NULL, -- 'DD/MM/YYYY'
  dt_fim_orig         VARCHAR(10)   NOT NULL, -- 'DD/MM/YYYY'
  dt_prorrogacao_fim  VARCHAR(10),            -- 'DD/MM/YYYY', sobrescrita a cada prorrogação
  vl_teto_inicial     NUMERIC(15,2) NOT NULL,
  vl_aditivo_1        NUMERIC(15,2),
  vl_aditivo_2        NUMERIC(15,2),
  vl_saldo_calculado  NUMERIC(15,2),          -- reflete só o saldo inicial
  ds_obs_juridica     TEXT                    -- suspensões e datas de corte em texto livre
);

CREATE TABLE IF NOT EXISTS source.tb_itens_lpu_origem (
  id_seq              BIGINT        PRIMARY KEY,
  cd_contrato         VARCHAR(20)   NOT NULL, -- sem FK formal
  cd_item_servico     VARCHAR(20)   NOT NULL,
  vl_unitario         NUMERIC(18,4) NOT NULL,
  dt_inicio_vigencia  DATE          NOT NULL,
  dt_fim_vigencia     DATE,                   -- pode continuar NULL após um reajuste
  nr_aditivo_origem   INTEGER                 -- NULL para o preço original
);

CREATE TABLE IF NOT EXISTS source.tb_medicoes_campo (
  id_boletim          VARCHAR(30)   PRIMARY KEY,
  cd_contrato         VARCHAR(20)   NOT NULL,
  cd_item_servico     VARCHAR(20)   NOT NULL,
  dt_execucao_servico DATE          NOT NULL, -- competência
  dt_aprovacao_campo  DATE,
  qtd_medida          NUMERIC(15,4) NOT NULL,
  pct_sla_atingido    NUMERIC(5,2)            -- bruto, sem deflator
);

CREATE TABLE IF NOT EXISTS source.tb_faturas_sap (
  nr_doc_miro         VARCHAR(20)   NOT NULL,
  cd_contrato         VARCHAR(20)   NOT NULL,
  id_boletim_ref      VARCHAR(30),            -- NULL quando a fatura precede o boletim
  tp_movimento        VARCHAR(10)   NOT NULL CHECK (tp_movimento IN ('FATURA', 'ESTORNO')),
  dt_emissao_nf       DATE          NOT NULL,
  qtd_faturada        NUMERIC(15,4) NOT NULL,
  vl_unitario_cobrado NUMERIC(18,4) NOT NULL,
  vl_total_movimento  NUMERIC(15,2) NOT NULL  -- sempre positivo, inclusive no ESTORNO
);

CREATE TABLE IF NOT EXISTS source.tb_anexos_ged (
  id_anexo              BIGINT       PRIMARY KEY,
  cd_contrato           VARCHAR(20)  NOT NULL,
  tp_documento          VARCHAR(30)  NOT NULL, -- CONTRATO, ADITIVO, TERMO_SUSPENSAO, TERMO_ENCERRAMENTO
  nm_arquivo            VARCHAR(255) NOT NULL,
  dt_upload             TIMESTAMP    NOT NULL,
  conteudo_extraido_txt TEXT
);
