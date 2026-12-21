import { Injectable } from '@nestjs/common';
import { Decimal } from 'decimal.js';
import { toDbDate, type IsoDate } from '../common/domain/dates.js';
import { money } from '../common/domain/money.js';
import type { MovementType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface NewMovement {
  idempotencyKey: string;
  contractId: string;
  docNumber: string;
  bulletinRef: string | null;
  measurementId: string | null;
  type: MovementType;
  issueDate: IsoDate;
  quantity: Decimal;
  unitPrice: Decimal;
  /** Com sinal: negativo no ESTORNO. */
  amount: Decimal;
}

export interface BalanceResult {
  inserted: boolean;
  movementId: string;
  ceiling: Decimal;
  consumedBefore: Decimal;
  consumedAfter: Decimal;
  available: Decimal;
  exceeded: boolean;
}

/**
 * Controle de saldo do contrato. Cada lançamento é registrado numa transação
 * que trava a linha do contrato (SELECT ... FOR UPDATE).
 *
 * Sem o lock, duas transações concorrentes leem o mesmo consumo, cada uma vê
 * saldo para o seu lançamento e as duas gravam: o teto estoura sem que
 * nenhuma perceba. Com o lock, a segunda só lê o consumo depois que a primeira
 * confirma, então cada lançamento vê o saldo real.
 *
 * A chave de idempotência (UNIQUE no banco) garante que o mesmo lançamento,
 * reenviado, consome uma única vez.
 */
@Injectable()
export class BalanceService {
  constructor(private readonly prisma: PrismaService) {}

  register(movement: NewMovement): Promise<BalanceResult> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ initial_ceiling: { toString(): string } }>>`
        SELECT initial_ceiling FROM core.contracts WHERE id = ${movement.contractId}::uuid FOR UPDATE`;
      if (locked.length === 0) throw new Error(`Contrato inexistente: ${movement.contractId}`);

      const ceiling = await this.ceilingAt(tx, movement.contractId, money(locked[0].initial_ceiling), movement.issueDate);
      const consumedBefore = await this.consumed(tx, movement.contractId);

      const existing = await tx.invoiceMovement.findUnique({
        where: { idempotencyKey: movement.idempotencyKey },
        select: { id: true },
      });
      if (existing) {
        return this.result(false, existing.id, ceiling, consumedBefore, consumedBefore);
      }

      const created = await tx.invoiceMovement.create({
        data: {
          idempotencyKey: movement.idempotencyKey,
          contractId: movement.contractId,
          docNumber: movement.docNumber,
          bulletinRef: movement.bulletinRef,
          measurementId: movement.measurementId,
          type: movement.type,
          issueDate: toDbDate(movement.issueDate),
          quantity: movement.quantity.toFixed(),
          unitPrice: movement.unitPrice.toFixed(),
          amount: movement.amount.toFixed(),
        },
        select: { id: true },
      });
      return this.result(true, created.id, ceiling, consumedBefore, consumedBefore.plus(movement.amount));
    });
  }

  /** Saldo atual do contrato, sem lock (leitura para exibição). */
  async snapshot(contractId: string, date: IsoDate) {
    const contract = await this.prisma.contract.findUniqueOrThrow({
      where: { id: contractId },
      select: { initialCeiling: true },
    });
    const ceiling = await this.ceilingAt(this.prisma, contractId, money(contract.initialCeiling), date);
    const consumed = await this.consumed(this.prisma, contractId);
    return { ceiling, consumed, available: ceiling.minus(consumed) };
  }

  private async consumed(db: Pick<PrismaService, 'invoiceMovement'>, contractId: string): Promise<Decimal> {
    const sum = await db.invoiceMovement.aggregate({ where: { contractId }, _sum: { amount: true } });
    return money(sum._sum.amount ?? 0);
  }

  /** Teto = inicial + aditivos de valor aprovados em vigor na data. */
  private async ceilingAt(
    db: Pick<PrismaService, 'contractEvent'>,
    contractId: string,
    initialCeiling: Decimal,
    date: IsoDate,
  ): Promise<Decimal> {
    const addenda = await db.contractEvent.aggregate({
      where: {
        contractId,
        type: 'ADITIVO_VALOR',
        status: 'APPROVED',
        OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: toDbDate(date) } }],
      },
      _sum: { amount: true },
    });
    return initialCeiling.plus(money(addenda._sum.amount ?? 0));
  }

  private result(
    inserted: boolean,
    movementId: string,
    ceiling: Decimal,
    consumedBefore: Decimal,
    consumedAfter: Decimal,
  ): BalanceResult {
    return {
      inserted,
      movementId,
      ceiling,
      consumedBefore,
      consumedAfter,
      available: ceiling.minus(consumedAfter),
      exceeded: consumedAfter.greaterThan(ceiling),
    };
  }
}
