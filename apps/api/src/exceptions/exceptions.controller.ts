import { Body, Controller, Get, Header, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AppAbility } from '../auth/ability.factory.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { CheckPolicy } from '../auth/check-policy.decorator.js';
import { CurrentAbility, CurrentUser } from '../auth/current-user.decorator.js';
import { ApiProblems } from '../common/http/api-problems.decorator.js';
import { PRIVATE_REVALIDATE } from '../common/http/cache.js';
import { openApi } from '../common/http/openapi.js';
import { pageSchema, paginated, paginationSchema } from '../common/http/pagination.js';
import { createdDecisionSchema, exceptionSummarySchema, workspaceSchema } from '../common/http/representations.js';
import { SSE_HEADERS, toSse } from '../common/http/sse.js';
import { ExceptionsService } from './exceptions.service.js';

const idParam = z.uuid();

const listQuery = z.object({
  status: z.enum(['OPEN', 'CONFIRMED', 'DISMISSED']).optional(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  contract: z.string().max(20).optional().describe('Código do contrato'),
  rule: z.string().max(40).optional().describe('Código da regra (ex.: BILLING_DIVERGENCE)'),
  sort: z
    .enum(['createdAt', '-createdAt', 'severity', '-severity', 'difference', '-difference', 'competenceDate', '-competenceDate'])
    .default('-severity'),
  ...paginationSchema,
});

export const rejectionReasons = [
  'EVENT_NOT_CONSIDERED',
  'SOURCE_DATA_ERROR',
  'WITHIN_TOLERANCE',
  'DUPLICATE_ALERT',
  'OTHER',
] as const;

/** Rejeitar exige motivo da lista fechada e comentário: é o feedback estruturado sobre a regra. */
const decisionBody = z.discriminatedUnion('outcome', [
  z.object({
    outcome: z.literal('CONFIRMED'),
    comment: z.string().trim().max(2000).optional(),
    notificationDraft: z.string().max(10000).optional().describe('Minuta revisada pelo auditor'),
  }),
  z.object({
    outcome: z.literal('REJECTED'),
    rejectionReason: z.enum(rejectionReasons),
    comment: z.string().trim().min(10, 'explique o motivo em ao menos 10 caracteres').max(2000),
  }),
]);

type ClosableRequest = { on(event: 'close', listener: () => void): void };

@ApiTags('exceptions')
@ApiBearerAuth()
@Controller('exceptions')
export class ExceptionsController {
  constructor(private readonly exceptions: ExceptionsService) {}

  @Get()
  @CheckPolicy('read', 'AuditException')
  @Header('Cache-Control', PRIVATE_REVALIDATE)
  @ApiOperation({ summary: 'Lista as exceções da regional do usuário, com filtros, ordenação e paginação' })
  @ApiOkResponse({ schema: openApi(pageSchema(exceptionSummarySchema)) })
  @ApiProblems(400, 401)
  async list(@Query({ schema: listQuery }) query: z.infer<typeof listQuery>, @CurrentAbility() ability: AppAbility) {
    const { data, total } = await this.exceptions.list(ability, query);
    const { page, pageSize, ...filters } = query;
    return paginated(data, { page, pageSize, total, path: '/exceptions', query: filters });
  }

  @Get(':id')
  @CheckPolicy('read', 'AuditException')
  @Header('Cache-Control', PRIVATE_REVALIDATE)
  @ApiOperation({
    summary: 'Workspace da exceção',
    description:
      'Memória de cálculo determinística, cláusula literal que a fundamenta, estado do contrato na competência e decisões.',
  })
  @ApiOkResponse({ schema: openApi(workspaceSchema) })
  @ApiProblems(400, 401, 404)
  workspace(@Param('id', { schema: idParam }) id: string, @CurrentAbility() ability: AppAbility) {
    return this.exceptions.workspace(ability, id);
  }

  @Get(':id/notification-draft')
  @CheckPolicy('read', 'AuditException')
  @Header('Content-Type', SSE_HEADERS['Content-Type'])
  @Header('Cache-Control', SSE_HEADERS['Cache-Control'])
  @Header('X-Accel-Buffering', SSE_HEADERS['X-Accel-Buffering'])
  @ApiOperation({
    summary: 'Minuta de notificação gerada por IA (Server-Sent Events)',
    description:
      'Eventos `chunk` ({ text }), depois `done`, ou `error` se a IA falhar. É uma sugestão: só vale após a decisão humana.',
  })
  @ApiProduces('text/event-stream')
  @ApiOkResponse({ description: 'Stream SSE com eventos chunk, done ou error', schema: { type: 'string' } })
  @ApiProblems(400, 401, 404)
  async *notificationDraft(
    @Param('id', { schema: idParam }) id: string,
    @CurrentAbility() ability: AppAbility,
    @Req() request: ClosableRequest,
  ) {
    // Permissão e dados antes do primeiro byte: um 404 continua sendo 404.
    const prompt = await this.exceptions.prepareDraft(ability, id);
    const abort = new AbortController();
    request.on('close', () => abort.abort());
    yield* toSse(this.exceptions.streamDraft(prompt, abort.signal), { generatedBy: 'ai', requiresHumanDecision: true });
  }

  @Post(':id/decisions')
  @CheckPolicy('decide', 'AuditException')
  @ApiOperation({
    summary: 'Registra a decisão humana sobre a exceção',
    description:
      'CONFIRMED fecha a exceção como procedente. REJECTED exige motivo e comentário. Uma exceção só recebe uma decisão (409 na segunda).',
  })
  @ApiCreatedResponse({
    description: 'Decisão registrada; o header Location aponta para ela',
    schema: openApi(createdDecisionSchema),
  })
  @ApiProblems(400, 401, 403, 404, 409)
  async decide(
    @Param('id', { schema: idParam }) id: string,
    @Body({ schema: decisionBody }) body: z.infer<typeof decisionBody>,
    @CurrentAbility() ability: AppAbility,
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) response: { location(url: string): void },
  ) {
    const decision = await this.exceptions.decide(ability, user, id, body);
    response.location(decision._links.self.href);
    return decision;
  }
}
