import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { regionalFilter, type AppAbility } from '../auth/ability.factory.js';
import type { AuthenticatedUser } from '../auth/authenticated-user.js';
import { AuditService } from '../audit/audit.service.js';
import { toIsoDate } from '../common/domain/dates.js';
import type { ListedEventView, ReviewedEventView } from '../common/http/representations.js';
import { presentEvent } from '../contracts/contracts.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ContractEventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    ability: AppAbility,
    filters: { status?: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'; contract?: string; page: number; pageSize: number },
  ): Promise<{ data: ListedEventView[]; total: number }> {
    const where: Prisma.ContractEventWhereInput = {
      contract: {
        ...regionalFilter(ability, 'read', 'ContractEvent'),
        ...(filters.contract ? { code: filters.contract } : {}),
      },
      status: filters.status,
    };
    const [rows, total] = await Promise.all([
      this.prisma.contractEvent.findMany({
        where,
        include: { contract: { select: { code: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
      this.prisma.contractEvent.count({ where }),
    ]);
    const data = rows.map((row) => ({
      ...presentEvent(row),
      contract: { code: row.contract.code },
      _links: { self: { href: `/contract-events/${row.id}` }, contract: { href: `/contracts/${row.contract.code}` } },
    }));
    return { data, total };
  }

  /**
   * Revisão humana de um evento proposto pela IA. Aprovado, ele passa a valer
   * no cálculo, e o contrato é reauditado na hora.
   */
  async review(
    ability: AppAbility,
    user: AuthenticatedUser,
    id: string,
    input: { status: 'APPROVED' | 'REJECTED'; reviewNote?: string },
  ): Promise<ReviewedEventView> {
    const event = await this.prisma.contractEvent.findFirst({
      where: { id, contract: regionalFilter(ability, 'review', 'ContractEvent') },
    });
    if (!event) throw new NotFoundException('Evento não encontrado.');

    const { count } = await this.prisma.contractEvent.updateMany({
      where: { id, status: 'PENDING_REVIEW' },
      data: { status: input.status, reviewedById: user.id, reviewedAt: new Date(), reviewNote: input.reviewNote ?? null },
    });
    if (count === 0) throw new ConflictException('O evento já foi revisado.');

    const audit = await this.audit.auditContract(event.contractId, toIsoDate(new Date()));
    const updated = await this.prisma.contractEvent.findUniqueOrThrow({ where: { id } });
    return { ...presentEvent(updated), audit };
  }
}
