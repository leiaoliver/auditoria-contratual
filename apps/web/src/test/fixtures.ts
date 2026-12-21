import type { ContractDetail, ExceptionSummary, ListedEvent, Timeline, Workspace } from "@/types/api";

/** Dados de exemplo no formato da API, para os testes de componentes. */

export const exceptionFixture: ExceptionSummary = {
  id: "e1",
  ruleCode: "BILLING_DIVERGENCE",
  severity: "HIGH",
  status: "OPEN",
  summary: "Boletim B-001-01 faturado 125.00 acima do valor esperado.",
  competenceDate: "2025-03-15",
  expectedAmount: "1000.00",
  chargedAmount: "1125.00",
  difference: "125.00",
  contract: { code: "CT-001", category: "Manutenção", regional: "SUL" },
  measurement: { bulletinId: "B-001-01", itemCode: "MAN-01" },
  invoice: null,
  createdAt: "2026-12-21T10:00:00Z",
};

export const workspaceFixture: Workspace = {
  ...exceptionFixture,
  calculation: {
    summary: "Boletim B-001-01 faturado 125.00 acima do valor esperado.",
    referenceDate: "2026-12-21",
    steps: [
      { label: "Competência (data de execução)", value: "2025-03-15" },
      { label: "Preço unitário vigente do item MAN-01", value: "100.0000", detail: "preço original, desde 2025-01-01" },
      { label: "Valor medido", value: "1000.00", detail: "10 x 100.0000" },
      { label: "Diferença (faturado - esperado)", value: "125.00" },
    ],
  },
  stateAtCompetence: { situation: "ACTIVE", termStart: "2025-01-01", termEnd: "2025-12-31", cutoffDate: null, ceiling: "50000.00" },
  clause: {
    text: "O preço unitário do item MAN-01 é de R$ 100,00 por hora.",
    source: { kind: "LEGAL_DOCUMENT", id: "d1", fileName: "contrato-ct-001.pdf" },
  },
  decisions: [],
};

export const contractFixture: ContractDetail = {
  code: "CT-001",
  category: "Manutenção",
  regional: "SUL",
  startDate: "2025-01-01",
  originalEndDate: "2025-12-31",
  currentTermEnd: "2025-12-31",
  situationToday: "EXPIRED",
  balance: { ceiling: "50000.00", consumed: "49440.00", available: "560.00" },
  pendingReviewEvents: 1,
  documents: [],
};

export const timelineFixture: Timeline = {
  contract: { code: "CT-001", category: "Manutenção", regional: "SUL" },
  competence: "2025-03-15",
  stateAtCompetence: {
    situation: "ACTIVE",
    termStart: "2025-01-01",
    termEnd: "2025-12-31",
    cutoffDate: null,
    ceiling: "50000.00",
    governingEventIds: [],
  },
  versions: [
    {
      from: "2025-01-01",
      to: "2025-05-31",
      situation: "ACTIVE",
      termEnd: "2025-12-31",
      cutoffDate: null,
      ceiling: "50000.00",
      prices: [{ itemCode: "MAN-01", unitPrice: "100.0000", amendmentNumber: null }],
      governingEventIds: [],
      current: true,
    },
    {
      from: "2025-06-01",
      to: null,
      situation: "ACTIVE",
      termEnd: "2025-12-31",
      cutoffDate: null,
      ceiling: "50000.00",
      prices: [{ itemCode: "MAN-01", unitPrice: "112.5000", amendmentNumber: 1 }],
      governingEventIds: ["ev1"],
      current: false,
    },
  ],
  events: [
    {
      id: "ev1",
      type: "ADITIVO_LPU",
      status: "APPROVED",
      origin: "SOURCE_COLUMNS",
      effectiveFrom: "2025-06-01",
      effectiveTo: null,
      amount: null,
      details: null,
      literalExcerpt: "Fica reajustado o preço do item MAN-01 para R$ 112,50.",
      reviewedAt: null,
      reviewNote: null,
      createdAt: "2026-12-21T10:00:00Z",
      affectsCalculation: true,
    },
    {
      id: "ev2",
      type: "ADITIVO_LPU",
      status: "PENDING_REVIEW",
      origin: "AI_EXTRACTION",
      effectiveFrom: "2025-09-01",
      effectiveTo: null,
      amount: null,
      details: null,
      literalExcerpt: "Novo preço a partir de setembro.",
      reviewedAt: null,
      reviewNote: null,
      createdAt: "2026-12-21T10:00:00Z",
      affectsCalculation: false,
    },
  ],
};

export const pendingEventFixture: ListedEvent = {
  ...timelineFixture.events[1],
  contract: { code: "CT-001" },
};
