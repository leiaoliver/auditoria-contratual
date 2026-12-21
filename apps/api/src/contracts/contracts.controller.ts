import { Body, Controller, Get, Header, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AppAbility } from '../auth/ability.factory.js';
import { CheckPolicy } from '../auth/check-policy.decorator.js';
import { CurrentAbility } from '../auth/current-user.decorator.js';
import { parseIsoDate, toIsoDate } from '../common/domain/dates.js';
import { ApiProblems } from '../common/http/api-problems.decorator.js';
import { PRIVATE_REVALIDATE } from '../common/http/cache.js';
import { openApi } from '../common/http/openapi.js';
import { pageSchema, paginated, paginationSchema } from '../common/http/pagination.js';
import { contractDetailSchema, contractSummarySchema, timelineSchema } from '../common/http/representations.js';
import { SSE_HEADERS, toSse } from '../common/http/sse.js';
import { AssistantService } from './assistant.service.js';
import { ContractsService } from './contracts.service.js';

export const isoDateSchema = z.string().refine((value) => {
  try {
    parseIsoDate(value);
    return true;
  } catch {
    return false;
  }
}, 'data no formato YYYY-MM-DD');

const codeParam = z.string().regex(/^[A-Za-z0-9-]{1,20}$/, 'código de contrato inválido');
const listQuery = z.object(paginationSchema);
const timelineQuery = z.object({
  competencia: isoDateSchema.optional().describe('Data de competência (YYYY-MM-DD). Padrão: hoje'),
});
const askBody = z.object({
  question: z.string().trim().min(3).max(500),
  competencia: isoDateSchema.optional().describe('Data de referência do estado do contrato. Padrão: hoje'),
});

type ClosableRequest = { on(event: 'close', listener: () => void): void };

@ApiTags('contracts')
@ApiBearerAuth()
@Controller('contracts')
export class ContractsController {
  constructor(
    private readonly contracts: ContractsService,
    private readonly assistant: AssistantService,
  ) {}

  @Get()
  @CheckPolicy('read', 'Contract')
  @Header('Cache-Control', PRIVATE_REVALIDATE)
  @ApiOperation({ summary: 'Lista os contratos da regional do usuário' })
  @ApiOkResponse({ schema: openApi(pageSchema(contractSummarySchema)) })
  @ApiProblems(400, 401)
  async list(@Query({ schema: listQuery }) query: z.infer<typeof listQuery>, @CurrentAbility() ability: AppAbility) {
    const { data, total } = await this.contracts.list(ability, query.page, query.pageSize);
    return paginated(data, { ...query, total, path: '/contracts', query: {} });
  }

  @Get(':code')
  @CheckPolicy('read', 'Contract')
  @Header('Cache-Control', PRIVATE_REVALIDATE)
  @ApiOperation({ summary: 'Contrato com saldo atual e links para os recursos relacionados' })
  @ApiOkResponse({ schema: openApi(contractDetailSchema) })
  @ApiProblems(400, 401, 404)
  detail(@Param('code', { schema: codeParam }) code: string, @CurrentAbility() ability: AppAbility) {
    return this.contracts.detail(ability, code, toIsoDate(new Date()));
  }

  @Get(':code/timeline')
  @CheckPolicy('read', 'Contract')
  @Header('Cache-Control', PRIVATE_REVALIDATE)
  @ApiOperation({
    summary: 'Linha do tempo jurídica consolidada',
    description:
      'Versões do contrato (períodos sem mudança de vigência, situação, teto e preços), com a versão vigente na competência marcada como current, e todos os eventos. Só eventos aprovados afetam o cálculo.',
  })
  @ApiOkResponse({ schema: openApi(timelineSchema) })
  @ApiProblems(400, 401, 404)
  timeline(
    @Param('code', { schema: codeParam }) code: string,
    @Query({ schema: timelineQuery }) query: z.infer<typeof timelineQuery>,
    @CurrentAbility() ability: AppAbility,
  ) {
    return this.contracts.timeline(ability, code, query.competencia ?? toIsoDate(new Date()));
  }

  @Post(':code/ask')
  @HttpCode(200)
  @CheckPolicy('ask', 'Contract')
  @Header('Content-Type', SSE_HEADERS['Content-Type'])
  @Header('Cache-Control', SSE_HEADERS['Cache-Control'])
  @Header('X-Accel-Buffering', SSE_HEADERS['X-Accel-Buffering'])
  @ApiOperation({
    summary: 'Assistente de perguntas sobre o contrato (Server-Sent Events)',
    description:
      'Resposta em streaming: eventos `chunk` ({ text }), depois `done`, ou `error` se a IA falhar. A resposta usa só o estado calculado pelo sistema e as cláusulas do contrato, citando [evento:ID].',
  })
  @ApiProduces('text/event-stream')
  @ApiOkResponse({ description: 'Stream SSE com eventos chunk, done ou error', schema: { type: 'string' } })
  @ApiProblems(400, 401, 404)
  async *ask(
    @Param('code', { schema: codeParam }) code: string,
    @Body({ schema: askBody }) body: z.infer<typeof askBody>,
    @CurrentAbility() ability: AppAbility,
    @Req() request: ClosableRequest,
  ) {
    // Permissão e contexto antes do primeiro byte: um 404 continua sendo 404.
    const { prompt, knownIds } = await this.assistant.prepare(
      ability,
      code,
      body.question,
      body.competencia ?? toIsoDate(new Date()),
    );
    const abort = new AbortController();
    request.on('close', () => abort.abort());
    yield* toSse(this.assistant.answer(prompt, knownIds, abort.signal));
  }
}
