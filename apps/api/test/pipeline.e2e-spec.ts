import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { BalanceService, type NewMovement } from '../src/balance/balance.service.js';
import { money } from '../src/common/domain/money.js';
import { PipelineService } from '../src/pipeline/pipeline.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase } from './support/reset-database.js';

const REFERENCE_DATE = '2026-12-21';

describe('Pipeline e saldo (integração com o banco)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let pipeline: PipelineService;

  /** Retrato da origem: nenhuma etapa pode alterá-la. */
  const sourceFingerprint = () =>
    prisma.$queryRaw<Array<{ table: string; digest: string }>>`
      SELECT 'contratos' AS table, md5(string_agg(t::text, '|' ORDER BY t::text)) AS digest FROM source.tb_contratos_mestre t
      UNION ALL SELECT 'lpu', md5(string_agg(t::text, '|' ORDER BY t::text)) FROM source.tb_itens_lpu_origem t
      UNION ALL SELECT 'medicoes', md5(string_agg(t::text, '|' ORDER BY t::text)) FROM source.tb_medicoes_campo t
      UNION ALL SELECT 'faturas', md5(string_agg(t::text, '|' ORDER BY t::text)) FROM source.tb_faturas_sap t
      UNION ALL SELECT 'ged', md5(string_agg(t::text, '|' ORDER BY t::text)) FROM source.tb_anexos_ged t`;

  const coreCounts = async () => ({
    contracts: await prisma.contract.count(),
    snapshots: await prisma.contractSnapshot.count(),
    events: await prisma.contractEvent.count(),
    lpu: await prisma.lpuPrice.count(),
    measurements: await prisma.measurement.count(),
    movements: await prisma.invoiceMovement.count(),
    documents: await prisma.legalDocument.count(),
    extractions: await prisma.aiExtraction.count(),
  });

  beforeAll(async () => {
    await resetDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    prisma = app.get(PrismaService);
    pipeline = app.get(PipelineService);
    await pipeline.run(REFERENCE_DATE);
  }, 60_000);

  afterAll(() => app.close());

  it('reprocessar não duplica nada, não chama a IA de novo e não altera a origem', async () => {
    const sourceBefore = await sourceFingerprint();
    const countsBefore = await coreCounts();

    const summary = await pipeline.run(REFERENCE_DATE);

    expect(await coreCounts()).toEqual(countsBefore);
    expect(await sourceFingerprint()).toEqual(sourceBefore);
    expect(summary.ingestion.snapshotsCreated).toBe(0);
    expect(summary.ingestion.invoiceMovementsCreated).toBe(0);
    expect(summary.extraction.processed).toBe(0);
    expect(summary.extraction.skipped).toBe(summary.extraction.documents);
    expect(summary.audit.created).toBe(0);
  });

  it('estorno é gravado negativo e as duas linhas idênticas da MIRO-5002 viram dois lançamentos', async () => {
    const reversal = await prisma.invoiceMovement.findFirstOrThrow({ where: { docNumber: 'MIRO-5001', type: 'ESTORNO' } });
    expect(money(reversal.amount).isNegative()).toBe(true);
    expect(await prisma.invoiceMovement.count({ where: { docNumber: 'MIRO-5002' } })).toBe(2);
  });

  it('todo evento proposto pela IA cita um trecho literal do documento do próprio contrato', async () => {
    const events = await prisma.contractEvent.findMany({
      where: { origin: 'AI_EXTRACTION' },
      include: { contract: { include: { documents: true } } },
    });
    expect(events.length).toBeGreaterThan(0);
    const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
    for (const event of events) {
      const texts = event.contract.documents.map((d) => normalize(d.content ?? ''));
      expect(texts.some((t) => t.includes(normalize(event.literalExcerpt ?? '')))).toBe(true);
    }
  });

  describe('saldo sob concorrência', () => {
    let contractId: string;

    beforeAll(async () => {
      // Contrato só do core, para não interferir nas exceções da massa de dados.
      const contract = await prisma.contract.create({
        data: {
          code: 'CT-CONC',
          category: 'MANUT',
          regional: 'SUL',
          startDate: new Date('2026-01-01'),
          originalEndDate: new Date('2026-12-31'),
          initialCeiling: '1000.00',
        },
      });
      contractId = contract.id;
    });

    afterAll(async () => {
      await prisma.invoiceMovement.deleteMany({ where: { contractId } });
      await prisma.contract.delete({ where: { id: contractId } });
    });

    const movement = (key: string, amount: string, type: NewMovement['type'] = 'FATURA'): NewMovement => ({
      idempotencyKey: key,
      contractId,
      docNumber: key,
      bulletinRef: null,
      measurementId: null,
      type,
      issueDate: '2026-06-01',
      quantity: money(1),
      unitPrice: money(amount).abs(),
      amount: money(amount),
    });

    it('20 lançamentos paralelos de 100 sobre teto de 1.000: cada um vê o saldo real', async () => {
      const balance = app.get(BalanceService);
      const results = await Promise.all(
        Array.from({ length: 20 }, (_, i) => balance.register(movement(`CONC-${i}`, '100.00'))),
      );

      const before = results.map((r) => r.consumedBefore.toFixed(2)).sort((a, b) => Number(a) - Number(b));
      expect(new Set(before).size).toBe(20);
      expect(before[0]).toBe('0.00');
      expect(before[19]).toBe('1900.00');
      expect(results.filter((r) => r.exceeded)).toHaveLength(10);
    }, 30_000);

    it('a mesma chave enviada 20 vezes em paralelo consome uma vez', async () => {
      const balance = app.get(BalanceService);
      const results = await Promise.all(Array.from({ length: 20 }, () => balance.register(movement('CONC-DUP', '50.00'))));

      expect(results.filter((r) => r.inserted)).toHaveLength(1);
      expect(new Set(results.map((r) => r.movementId)).size).toBe(1);
      expect(await prisma.invoiceMovement.count({ where: { idempotencyKey: 'CONC-DUP' } })).toBe(1);
    }, 30_000);

    it('estorno devolve saldo', async () => {
      const balance = app.get(BalanceService);
      const result = await balance.register(movement('CONC-EST', '-100.00', 'ESTORNO'));
      expect(result.consumedAfter.minus(result.consumedBefore).toFixed(2)).toBe('-100.00');
    });
  });
});
