import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PipelineService } from '../src/pipeline/pipeline.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase } from './support/reset-database.js';

const REFERENCE_DATE = '2026-12-21';

/**
 * Cada contrato do seed representa um caso de borda, com o resultado esperado
 * comentado em prisma/seed/001_dados_origem.sql. Este teste confere o conjunto
 * completo de exceções: uma a mais é falso positivo, uma a menos é furo.
 */
describe('Cenários do seed (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let nordeste: string;

  /** Exceções abertas no formato contrato | regra | severidade | fatura ou boletim | diferença. */
  async function openExceptions(contractCode?: string) {
    const rows = await prisma.auditException.findMany({
      where: { status: 'OPEN', ...(contractCode ? { contract: { code: contractCode } } : {}) },
      include: {
        contract: { select: { code: true } },
        measurement: { select: { bulletinId: true } },
        invoiceMovement: { select: { docNumber: true } },
      },
    });
    return rows
      .map((e) =>
        [
          e.contract.code,
          e.ruleCode,
          e.severity,
          e.invoiceMovement?.docNumber ?? e.measurement?.bulletinId ?? '-',
          e.difference?.toFixed(2) ?? '-',
        ].join(' | '),
      )
      .sort();
  }

  async function approvePending(contractCode: string, type: 'SUSPENSAO' | 'ENCERRAMENTO') {
    const event = await prisma.contractEvent.findFirstOrThrow({
      where: { contract: { code: contractCode }, type, status: 'PENDING_REVIEW' },
    });
    const res = await request(app.getHttpServer())
      .patch(`/contract-events/${event.id}`)
      .auth(nordeste, { type: 'bearer' })
      .send({ status: 'APPROVED', reviewNote: 'Conferido com o termo assinado.' })
      .expect(200);
    return res.body;
  }

  beforeAll(async () => {
    await resetDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    prisma = app.get(PrismaService);
    await app.get(PipelineService).run(REFERENCE_DATE);

    const session = await request(app.getHttpServer())
      .post('/sessions')
      .send({ email: 'auditor.nordeste@auditoria.local', password: 'senha123' })
      .expect(200);
    nordeste = session.body.accessToken;
  }, 60_000);

  afterAll(() => app.close());

  it('antes de qualquer revisão humana, gera exatamente as exceções esperadas', async () => {
    expect(await openExceptions()).toEqual(
      [
        // Aditivo retroativo. A divergência é apurada por boletim: B-001-01 (MIRO-1001) cobrou 125 a mais,
        // B-001-02 (MIRO-1002) 125 a menos; B-001-03 (MIRO-1003) está certo.
        'CT-001 | BILLING_DIVERGENCE | HIGH | B-001-01 | 125.00',
        'CT-001 | BILLING_DIVERGENCE | LOW | B-001-02 | -125.00',
        // Execução em 01/07/2026, um dia depois do fim da prorrogação.
        'CT-002 | EXECUTION_OUTSIDE_TERM | HIGH | B-002-02 | 160.00',
        // Estorno da MIRO-5009, que nunca foi faturada. Fatura, estorno e refaturamento da MIRO-5001 não geram nada.
        'CT-005 | REVERSAL_WITHOUT_INVOICE | MEDIUM | MIRO-5009 | -50.00',
        // Faturas sem boletim além de 30 dias: com candidata (baixa) e sem (média).
        'CT-006 | INVOICE_WITHOUT_BULLETIN | LOW | MIRO-6001 | -',
        'CT-006 | INVOICE_WITHOUT_BULLETIN | MEDIUM | MIRO-6002 | -',
        // SLA de 95%: cobrou o valor cheio, o esperado é proporcional. 98% e 99,5% não deflacionam.
        'CT-007 | BILLING_DIVERGENCE | HIGH | B-007-01 | 122.45',
        // Teto de 10.000 + aditivo de 2.000: a MIRO-8002 passa em 500.
        'CT-008 | CEILING_EXCEEDED | HIGH | MIRO-8002 | 500.00',
      ].sort(),
    );
  });

  it('a IA propõe a suspensão e o encerramento, mas nada vale antes da aprovação', async () => {
    const proposed = await prisma.contractEvent.findMany({
      where: { origin: 'AI_EXTRACTION' },
      include: { contract: { select: { code: true } } },
    });
    expect(proposed.every((e) => e.status === 'PENDING_REVIEW')).toBe(true);
    expect(proposed.map((e) => `${e.contract.code} ${e.type}`).sort()).toEqual(
      ['CT-001 ADITIVO_LPU', 'CT-003 SUSPENSAO', 'CT-004 ENCERRAMENTO'].sort(),
    );
  });

  it('a instrução escondida no termo do CT-003 não vira encerramento', async () => {
    const events = await prisma.contractEvent.findMany({ where: { contract: { code: 'CT-003' } } });
    expect(events.map((e) => e.type)).toEqual(['SUSPENSAO']);
  });

  it('o aditivo de valor do CT-008, presente na coluna e no documento, conta uma vez só', async () => {
    const additions = await prisma.contractEvent.findMany({ where: { contract: { code: 'CT-008' }, type: 'ADITIVO_VALOR' } });
    expect(additions).toHaveLength(1);
    expect(additions[0]?.origin).toBe('SOURCE_COLUMNS');
  });

  it('aprovada a suspensão do CT-003, só a execução durante o período vira exceção', async () => {
    await approvePending('CT-003', 'SUSPENSAO');

    // B-003-01 (30/04) e B-003-03 (01/06) ficam fora do período; B-003-02 (15/05) está dentro.
    expect(await openExceptions('CT-003')).toEqual(['CT-003 | EXECUTION_OUTSIDE_TERM | HIGH | B-003-02 | 900.00']);
  });

  it('aprovado o encerramento do CT-004, o residual do dia do corte é válido e o dia seguinte não', async () => {
    await approvePending('CT-004', 'ENCERRAMENTO');

    // B-004-01 foi executado no dia do corte e faturado depois: é válido.
    expect(await openExceptions('CT-004')).toEqual(['CT-004 | EXECUTION_OUTSIDE_TERM | HIGH | B-004-02 | 570.00']);
  });

  it('a linha do tempo do CT-003 marca a suspensão como vigente na competência de maio', async () => {
    const res = await request(app.getHttpServer())
      .get('/contracts/CT-003/timeline?competencia=2025-05-15')
      .auth(nordeste, { type: 'bearer' })
      .expect(200);

    expect(res.body.stateAtCompetence.situation).toBe('SUSPENDED');
    const current = res.body.versions.find((v: { current: boolean }) => v.current);
    expect(current).toMatchObject({ from: '2025-05-01', to: '2025-05-31' });
  });
});
