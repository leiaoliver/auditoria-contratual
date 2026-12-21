/**
 * Representações da API, espelhando apps/api/src/common/http/representations.ts
 * (a fonte da verdade, também publicada no Swagger em /docs-json).
 * Valores monetários chegam como texto decimal; datas como YYYY-MM-DD.
 */

export type Role = "AUDITOR" | "VIEWER";
export type Situation = "NOT_STARTED" | "ACTIVE" | "SUSPENDED" | "TERMINATED" | "EXPIRED";
export type Severity = "LOW" | "MEDIUM" | "HIGH";
export type ExceptionStatus = "OPEN" | "CONFIRMED" | "DISMISSED";
export type EventType = "ADITIVO_LPU" | "ADITIVO_VALOR" | "PRORROGACAO" | "SUSPENSAO" | "ENCERRAMENTO";
export type EventStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED";
export type RejectionReason =
  | "EVENT_NOT_CONSIDERED"
  | "SOURCE_DATA_ERROR"
  | "WITHIN_TOLERANCE"
  | "DUPLICATE_ALERT"
  | "OTHER";

export interface Link {
  href: string;
  method?: string;
}

export interface Page<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  _links: Record<string, Link>;
}

export interface SessionUser {
  name: string;
  role: Role;
  regional: string;
}

export interface Session {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: SessionUser;
}

export interface ContractEvent {
  id: string;
  type: EventType;
  status: EventStatus;
  origin: "SOURCE_COLUMNS" | "AI_EXTRACTION";
  effectiveFrom: string | null;
  effectiveTo: string | null;
  amount: string | null;
  details: unknown;
  literalExcerpt: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

export interface ContractDetail {
  code: string;
  category: string;
  regional: string;
  startDate: string;
  originalEndDate: string;
  currentTermEnd: string;
  situationToday: Situation;
  balance: { ceiling: string; consumed: string; available: string };
  pendingReviewEvents: number;
  documents: Array<{ id: string; type: string; fileName: string }>;
}

export interface ContractState {
  situation: Situation;
  termStart: string;
  termEnd: string;
  cutoffDate: string | null;
  ceiling: string;
}

export interface ContractVersion {
  from: string;
  to: string | null;
  situation: Situation;
  termEnd: string;
  cutoffDate: string | null;
  ceiling: string;
  prices: Array<{ itemCode: string; unitPrice: string; amendmentNumber: number | null }>;
  governingEventIds: string[];
  current: boolean;
}

export interface Timeline {
  contract: { code: string; category: string; regional: string };
  competence: string;
  stateAtCompetence: ContractState & { governingEventIds: string[] };
  versions: ContractVersion[];
  events: Array<ContractEvent & { affectsCalculation: boolean }>;
}

export interface ExceptionSummary {
  id: string;
  ruleCode: string;
  severity: Severity;
  status: ExceptionStatus;
  summary: string | null;
  competenceDate: string | null;
  expectedAmount: string | null;
  chargedAmount: string | null;
  difference: string | null;
  contract: { code: string; category: string; regional: string };
  measurement: { bulletinId: string; itemCode: string } | null;
  invoice: { docNumber: string; type: string } | null;
  createdAt: string;
}

export interface CalculationStep {
  label: string;
  value: string;
  detail?: string;
}

export interface Decision {
  id: string;
  outcome: "CONFIRMED" | "REJECTED";
  rejectionReason: RejectionReason | null;
  comment: string | null;
  decidedBy: string;
  createdAt: string;
}

export interface Clause {
  text: string;
  source: { kind: "CONTRACT_EVENT" | "LEGAL_DOCUMENT"; id: string; status?: string; fileName?: string };
}

export interface Workspace extends ExceptionSummary {
  calculation: { summary: string; steps: CalculationStep[]; referenceDate: string };
  stateAtCompetence: ContractState | null;
  clause: Clause | null;
  decisions: Decision[];
}

export interface ListedEvent extends ContractEvent {
  contract: { code: string };
}

export interface ReviewedEvent extends ContractEvent {
  audit: { contracts: number; created: number; updated: number; removed: number; open: number };
}

/** Corpo de erro da API (RFC 9457). */
export interface ProblemDetails {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  errors?: string[];
}
