import { z } from 'zod';

/**
 * Representações devolvidas pela API. Os serviços tipam o retorno com
 * z.infer destes schemas e o Swagger é gerado a partir deles: se a resposta
 * mudar e a documentação não, o tsc acusa.
 */

const isoDate = z.string().describe('Data YYYY-MM-DD');
const isoDateTime = z.string().describe('Data e hora ISO 8601');
const amount = z.string().describe('Valor decimal com 2 casas, como texto para não perder precisão');
const link = z.object({ href: z.string(), method: z.string().optional() });
const links = <K extends string>(...names: K[]) =>
  z.object(Object.fromEntries(names.map((n) => [n, link])) as Record<K, typeof link>);

export const situationSchema = z.enum(['NOT_STARTED', 'ACTIVE', 'SUSPENDED', 'TERMINATED', 'EXPIRED']);

export const contractEventSchema = z.object({
  id: z.string(),
  type: z.enum(['ADITIVO_LPU', 'ADITIVO_VALOR', 'PRORROGACAO', 'SUSPENSAO', 'ENCERRAMENTO']),
  status: z.enum(['PENDING_REVIEW', 'APPROVED', 'REJECTED']),
  origin: z.enum(['SOURCE_COLUMNS', 'AI_EXTRACTION']),
  effectiveFrom: isoDate.nullable(),
  effectiveTo: isoDate.nullable(),
  amount: amount.nullable(),
  details: z.unknown().describe('Campos extraídos ou derivados da origem'),
  literalExcerpt: z.string().nullable().describe('Trecho literal do documento que fundamenta o evento'),
  reviewedAt: isoDateTime.nullable(),
  reviewNote: z.string().nullable(),
  createdAt: isoDateTime,
  _links: z.object({ self: link }),
});

const contractLinks = links('self', 'timeline', 'exceptions', 'events', 'ask');

export const contractSummarySchema = z.object({
  code: z.string(),
  category: z.string(),
  regional: z.string(),
  startDate: isoDate,
  originalEndDate: isoDate,
  initialCeiling: amount,
  openExceptions: z.number(),
  _links: contractLinks,
});

export const contractDetailSchema = z.object({
  code: z.string(),
  category: z.string(),
  regional: z.string(),
  startDate: isoDate,
  originalEndDate: isoDate,
  currentTermEnd: isoDate,
  situationToday: situationSchema,
  balance: z.object({ ceiling: amount, consumed: amount, available: amount }),
  pendingReviewEvents: z.number(),
  documents: z.array(z.object({ id: z.string(), type: z.string(), fileName: z.string() })),
  _links: contractLinks,
});

const stateSchema = z.object({
  situation: situationSchema,
  termStart: isoDate,
  termEnd: isoDate,
  cutoffDate: isoDate.nullable(),
  ceiling: amount,
});

export const timelineSchema = z.object({
  contract: z.object({ code: z.string(), category: z.string(), regional: z.string() }),
  competence: isoDate,
  stateAtCompetence: stateSchema.extend({ governingEventIds: z.array(z.string()) }),
  versions: z.array(
    z.object({
      from: isoDate,
      to: isoDate.nullable(),
      situation: situationSchema,
      termEnd: isoDate,
      cutoffDate: isoDate.nullable(),
      ceiling: amount,
      prices: z.array(z.object({ itemCode: z.string(), unitPrice: z.string(), amendmentNumber: z.number().nullable() })),
      governingEventIds: z.array(z.string()),
      current: z.boolean().describe('Versão vigente na competência'),
    }),
  ),
  events: z.array(contractEventSchema.extend({ affectsCalculation: z.boolean().describe('Só eventos aprovados') })),
  _links: links('self', 'contract'),
});

export const exceptionSummarySchema = z.object({
  id: z.string(),
  ruleCode: z.string(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  status: z.enum(['OPEN', 'CONFIRMED', 'DISMISSED']),
  summary: z.string().nullable(),
  competenceDate: isoDate.nullable(),
  expectedAmount: amount.nullable(),
  chargedAmount: amount.nullable(),
  difference: amount.nullable(),
  contract: z.object({ code: z.string(), category: z.string(), regional: z.string() }),
  measurement: z.object({ bulletinId: z.string(), itemCode: z.string() }).nullable(),
  invoice: z.object({ docNumber: z.string(), type: z.string() }).nullable(),
  createdAt: isoDateTime,
  _links: z.object({ self: link, contract: link }),
});

export const decisionSchema = z.object({
  id: z.string(),
  outcome: z.enum(['CONFIRMED', 'REJECTED']),
  rejectionReason: z
    .enum(['EVENT_NOT_CONSIDERED', 'SOURCE_DATA_ERROR', 'WITHIN_TOLERANCE', 'DUPLICATE_ALERT', 'OTHER'])
    .nullable(),
  comment: z.string().nullable(),
  decidedBy: z.string(),
  createdAt: isoDateTime,
});

export const workspaceSchema = exceptionSummarySchema.extend({
  calculation: z.object({
    summary: z.string(),
    steps: z.array(z.object({ label: z.string(), value: z.string(), detail: z.string().optional() })),
    referenceDate: isoDate,
  }),
  stateAtCompetence: stateSchema.nullable(),
  clause: z
    .object({
      text: z.string(),
      source: z.object({
        kind: z.enum(['CONTRACT_EVENT', 'LEGAL_DOCUMENT']),
        id: z.string(),
        status: z.string().optional(),
        fileName: z.string().optional(),
      }),
    })
    .nullable()
    .describe('Cláusula literal que fundamenta a exceção'),
  decisions: z.array(decisionSchema),
  _links: links('self', 'contract', 'timeline', 'notificationDraft', 'decisions'),
});

export const createdDecisionSchema = decisionSchema.extend({
  exceptionId: z.string(),
  _links: links('self', 'exception'),
});

export const listedEventSchema = contractEventSchema.extend({
  contract: z.object({ code: z.string() }),
  _links: z.object({ self: link, contract: link }),
});

export const reviewedEventSchema = contractEventSchema.extend({
  audit: z
    .object({ contracts: z.number(), created: z.number(), updated: z.number(), removed: z.number(), open: z.number() })
    .describe('Resultado da reauditoria do contrato'),
});

export type ContractEventView = z.infer<typeof contractEventSchema>;
export type ContractSummaryView = z.infer<typeof contractSummarySchema>;
export type ContractDetailView = z.infer<typeof contractDetailSchema>;
export type TimelineView = z.infer<typeof timelineSchema>;
export type ExceptionSummaryView = z.infer<typeof exceptionSummarySchema>;
export type WorkspaceView = z.infer<typeof workspaceSchema>;
export type CreatedDecisionView = z.infer<typeof createdDecisionSchema>;
export type ListedEventView = z.infer<typeof listedEventSchema>;
export type ReviewedEventView = z.infer<typeof reviewedEventSchema>;
