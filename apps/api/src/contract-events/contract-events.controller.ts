import { Body, Controller, Get, Header, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AppAbility } from '../auth/ability.factory.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { CheckPolicy } from '../auth/check-policy.decorator.js';
import { CurrentAbility, CurrentUser } from '../auth/current-user.decorator.js';
import { ApiProblems } from '../common/http/api-problems.decorator.js';
import { PRIVATE_REVALIDATE } from '../common/http/cache.js';
import { openApi } from '../common/http/openapi.js';
import { pageSchema, paginated, paginationSchema } from '../common/http/pagination.js';
import { listedEventSchema, reviewedEventSchema } from '../common/http/representations.js';
import { ContractEventsService } from './contract-events.service.js';

const listQuery = z.object({
  status: z.enum(['PENDING_REVIEW', 'APPROVED', 'REJECTED']).optional(),
  contract: z.string().max(20).optional().describe('Código do contrato'),
  ...paginationSchema,
});

const reviewBody = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  reviewNote: z.string().trim().max(2000).optional(),
});

@ApiTags('contract-events')
@ApiBearerAuth()
@Controller('contract-events')
export class ContractEventsController {
  constructor(private readonly events: ContractEventsService) {}

  @Get()
  @CheckPolicy('read', 'ContractEvent')
  @Header('Cache-Control', PRIVATE_REVALIDATE)
  @ApiOperation({ summary: 'Eventos contratuais da regional (status=PENDING_REVIEW é a fila de revisão)' })
  @ApiOkResponse({ schema: openApi(pageSchema(listedEventSchema)) })
  @ApiProblems(400, 401)
  async list(@Query({ schema: listQuery }) query: z.infer<typeof listQuery>, @CurrentAbility() ability: AppAbility) {
    const { data, total } = await this.events.list(ability, query);
    const { page, pageSize, ...filters } = query;
    return paginated(data, { page, pageSize, total, path: '/contract-events', query: filters });
  }

  @Patch(':id')
  @CheckPolicy('review', 'ContractEvent')
  @ApiOperation({
    summary: 'Aprova ou rejeita um evento proposto pela IA',
    description: 'Só eventos PENDING_REVIEW podem ser revisados (409 nos demais). Depois da revisão, o contrato é reauditado.',
  })
  @ApiOkResponse({ schema: openApi(reviewedEventSchema) })
  @ApiProblems(400, 401, 403, 404, 409)
  review(
    @Param('id', { schema: z.uuid() }) id: string,
    @Body({ schema: reviewBody }) body: z.infer<typeof reviewBody>,
    @CurrentAbility() ability: AppAbility,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.events.review(ability, user, id, body);
  }
}
