import type { EventStatus, EventType, ExceptionStatus, RejectionReason, Role, Severity, Situation } from "@/types/api";

/** Rótulos em português para os códigos que a API devolve. */

export const RULE_LABELS: Record<string, string> = {
  BILLING_DIVERGENCE: "Divergência de cobrança",
  EXECUTION_OUTSIDE_TERM: "Execução fora da vigência",
  CEILING_EXCEEDED: "Teto contratual excedido",
  INVOICE_WITHOUT_BULLETIN: "Fatura sem boletim",
  REVERSAL_WITHOUT_INVOICE: "Estorno sem fatura",
};

export const ruleLabel = (code: string) => RULE_LABELS[code] ?? code;

export const SEVERITY_LABELS: Record<Severity, string> = {
  HIGH: "Divergência crítica",
  MEDIUM: "Atenção",
  LOW: "Baixa prioridade",
};

export const EXCEPTION_STATUS_LABELS: Record<ExceptionStatus, string> = {
  OPEN: "Aguardando validação humana",
  CONFIRMED: "Confirmada",
  DISMISSED: "Descartada",
};

export const SITUATION_LABELS: Record<Situation, string> = {
  NOT_STARTED: "Não iniciado",
  ACTIVE: "Vigente",
  SUSPENDED: "Suspenso",
  TERMINATED: "Encerrado",
  EXPIRED: "Vencido",
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  ADITIVO_LPU: "Aditivo de preço (LPU)",
  ADITIVO_VALOR: "Aditivo de valor",
  PRORROGACAO: "Prorrogação",
  SUSPENSAO: "Suspensão",
  ENCERRAMENTO: "Encerramento antecipado",
};

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  PENDING_REVIEW: "Aguardando revisão",
  APPROVED: "Aprovado",
  REJECTED: "Rejeitado",
};

export const REJECTION_REASON_LABELS: Record<RejectionReason, string> = {
  EVENT_NOT_CONSIDERED: "Evento contratual não considerado",
  SOURCE_DATA_ERROR: "Erro nos dados de origem",
  WITHIN_TOLERANCE: "Dentro da tolerância acordada",
  DUPLICATE_ALERT: "Alerta duplicado",
  OTHER: "Outro motivo",
};

export const ROLE_LABELS: Record<Role, string> = {
  AUDITOR: "Auditor",
  VIEWER: "Leitor",
};
