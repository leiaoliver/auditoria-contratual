import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { defineAbilityFor } from '../src/auth/ability.factory.js';
import { ContractEventsService } from '../src/contract-events/contract-events.service.js';
import { ContractsService } from '../src/contracts/contracts.service.js';
import { ExceptionsService } from '../src/exceptions/exceptions.service.js';
import { PipelineService } from '../src/pipeline/pipeline.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase } from './support/reset-database.js';

const REFERENCE_DATE = '2026-12-21';
const PASSWORD = 'senha123';

/** Lê uma resposta SSE inteira e devolve os eventos na ordem. */
function parseSse(body: string) {
  return body
    .split('\n\n')
    .filter(Boolean)
    .map((block) => {
      const event = /^event: (.*)$/m.exec(block)?.[1];
      const data = /^data: (.*)$/m.exec(block)?.[1];
      return { event, data: data ? JSON.parse(data) : null };
    });
}

describe('BFF (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const token: Record<'auditorSul' | 'viewerSul' | 'auditorNordeste', string> = {
    auditorSul: '',
    viewerSul: '',
    auditorNordeste: '',
  };
  const http = () => request(app.getHttpServer());

  async function login(email: string) {
    const res = await http().post('/sessions').send({ email, password: PASSWORD }).expect(200);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    await resetDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    prisma = app.get(PrismaService);
    await app.get(PipelineService).run(REFERENCE_DATE);

    token.auditorSul = await login('auditora.sul@auditoria.local');
    token.viewerSul = await login('leitor.sul@auditoria.local');
    token.auditorNordeste = await login('auditor.nordeste@auditoria.local');
  }, 60_000);

  afterAll(() => app.close());

  describe('sessões', () => {
    it('senha errada responde 401 sem revelar se o e-mail existe', async () => {
      const wrong = await http().post('/sessions').send({ email: 'auditora.sul@auditoria.local', password: 'x' }).expect(401);
      const unknown = await http().post('/sessions').send({ email: 'ninguem@auditoria.local', password: 'x' }).expect(401);
      expect(wrong.body.detail).toBe(unknown.body.detail);
      expect(wrong.headers['content-type']).toContain('application/problem+json');
    });

    it('sem token responde 401', async () => {
      await http().get('/contracts').expect(401);
    });

    it('token adulterado responde 401', async () => {
      await http().get('/contracts').auth(`${token.auditorSul}x`, { type: 'bearer' }).expect(401);
    });
  });

  describe('isolamento entre regionais', () => {
    it('a lista só traz contratos da regional do token', async () => {
      const res = await http().get('/contracts').auth(token.auditorSul, { type: 'bearer' }).expect(200);
      const regionals = new Set(res.body.data.map((c: { regional: string }) => c.regional));
      expect([...regionals]).toEqual(['SUL']);
      expect(res.headers['cache-control']).toBe('private, no-cache');
    });

    it('contrato de outra regional responde 404 em todos os endpoints', async () => {
      const auth = { type: 'bearer' } as const;
      await http().get('/contracts/CT-003').auth(token.auditorSul, auth).expect(404);
      await http().get('/contracts/CT-003/timeline').auth(token.auditorSul, auth).expect(404);
      await http().post('/contracts/CT-003/ask').auth(token.auditorSul, auth).send({ question: 'Qual a vigência?' }).expect(404);
      await http().get('/contracts/CT-001').auth(token.auditorNordeste, auth).expect(404);
    });

    it('exceção e evento de outra regional respondem 404', async () => {
      const foreignException = await prisma.auditException.findFirstOrThrow({ where: { contract: { regional: 'NORDESTE' } } });
      const foreignEvent = await prisma.contractEvent.findFirstOrThrow({ where: { contract: { regional: 'NORDESTE' } } });
      const auth = { type: 'bearer' } as const;

      await http().get(`/exceptions/${foreignException.id}`).auth(token.auditorSul, auth).expect(404);
      await http().get(`/exceptions/${foreignException.id}/notification-draft`).auth(token.auditorSul, auth).expect(404);
      await http()
        .post(`/exceptions/${foreignException.id}/decisions`)
        .auth(token.auditorSul, auth)
        .send({ outcome: 'CONFIRMED' })
        .expect(404);
      await http().patch(`/contract-events/${foreignEvent.id}`).auth(token.auditorSul, auth).send({ status: 'APPROVED' }).expect(404);

      const list = await http().get('/exceptions?pageSize=100').auth(token.auditorSul, auth).expect(200);
      expect(list.body.data.every((e: { contract: { regional: string } }) => e.contract.regional === 'SUL')).toBe(true);
    });
    it('sem o guard, o filtro da consulta ainda bloqueia a outra regional', async () => {
      // Chama os serviços direto, como faria um endpoint novo que esquecesse o @CheckPolicy.
      const ability = defineAbilityFor({ id: 'x', name: 'Sul', role: 'AUDITOR', regional: 'SUL' });
      const foreignException = await prisma.auditException.findFirstOrThrow({ where: { contract: { regional: 'NORDESTE' } } });

      await expect(app.get(ContractsService).findAccessible(ability, 'CT-003')).rejects.toMatchObject({ status: 404 });
      await expect(app.get(ExceptionsService).workspace(ability, foreignException.id)).rejects.toMatchObject({ status: 404 });
      const events = await app.get(ContractEventsService).list(ability, { page: 1, pageSize: 100 });
      expect(events.total).toBeGreaterThan(0);
      const codes = await prisma.contract.findMany({ where: { regional: 'SUL' }, select: { code: true } });
      const sul = new Set(codes.map((c) => c.code));
      expect(events.data.every((e) => sul.has(e.contract.code))).toBe(true);
    });
  });

  describe('linha do tempo', () => {
    it('marca a versão vigente na competência e mostra a prorrogação', async () => {
      const res = await http()
        .get('/contracts/CT-002/timeline?competencia=2026-06-15')
        .auth(token.auditorSul, { type: 'bearer' })
        .expect(200);

      const current = res.body.versions.filter((v: { current: boolean }) => v.current);
      expect(current).toHaveLength(1);
      expect(res.body.stateAtCompetence.situation).toBe('ACTIVE');
      expect(res.body.stateAtCompetence.termEnd).toBe('2026-06-30');
      expect(res.body.events.some((e: { type: string }) => e.type === 'PRORROGACAO')).toBe(true);
    });

    it('competência inválida responde 400', async () => {
      await http().get('/contracts/CT-002/timeline?competencia=2026-02-30').auth(token.auditorSul, { type: 'bearer' }).expect(400);
    });
  });

  describe('exceções', () => {
    it('lista com filtro, paginação e links', async () => {
      const res = await http()
        .get('/exceptions?contract=CT-001&pageSize=1')
        .auth(token.auditorSul, { type: 'bearer' })
        .expect(200);

      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].contract.code).toBe('CT-001');
      expect(res.body._links.self.href).toContain('contract=CT-001');
    });

    it('o workspace traz memória de cálculo, cláusula e estado na competência', async () => {
      const exception = await prisma.auditException.findFirstOrThrow({
        where: { contract: { code: 'CT-001' }, ruleCode: 'BILLING_DIVERGENCE' },
      });
      const res = await http().get(`/exceptions/${exception.id}`).auth(token.auditorSul, { type: 'bearer' }).expect(200);

      expect(res.body.calculation.steps.length).toBeGreaterThan(0);
      expect(res.body.clause?.text).toBeTruthy();
      expect(res.body.stateAtCompetence.situation).toBe('ACTIVE');
      expect(res.body._links.decisions.method).toBe('POST');
    });

    it('a minuta chega em streaming e termina em done', async () => {
      const exception = await prisma.auditException.findFirstOrThrow({ where: { contract: { code: 'CT-001' } } });
      const res = await http()
        .get(`/exceptions/${exception.id}/notification-draft`)
        .auth(token.auditorSul, { type: 'bearer' })
        .buffer(true)
        .parse((response, callback) => {
          let data = '';
          response.on('data', (chunk: Buffer) => (data += chunk.toString('utf8')));
          response.on('end', () => callback(null, data));
        })
        .expect(200);

      expect(res.headers['content-type']).toContain('text/event-stream');
      const events = parseSse(res.body as string);
      expect(events.at(-1)).toEqual({ event: 'done', data: { generatedBy: 'ai', requiresHumanDecision: true } });
      expect(events.filter((e) => e.event === 'chunk').length).toBeGreaterThan(1);
    });
  });

  describe('cache condicional', () => {
    it('GET devolve ETag e responde 304 quando nada mudou', async () => {
      const first = await http().get('/contracts/CT-001/timeline').auth(token.auditorSul, { type: 'bearer' }).expect(200);
      expect(first.headers.etag).toBeDefined();

      await http()
        .get('/contracts/CT-001/timeline')
        .set('If-None-Match', first.headers.etag)
        .auth(token.auditorSul, { type: 'bearer' })
        .expect(304);
    });

    it('o ETag muda quando o recurso muda', async () => {
      const exception = await prisma.auditException.findFirstOrThrow({
        where: { contract: { regional: 'SUL' }, status: 'OPEN' },
        orderBy: { id: 'desc' },
      });
      const before = await http().get(`/exceptions/${exception.id}`).auth(token.auditorSul, { type: 'bearer' }).expect(200);

      await http()
        .post(`/exceptions/${exception.id}/decisions`)
        .auth(token.auditorSul, { type: 'bearer' })
        .send({ outcome: 'CONFIRMED' })
        .expect(201);

      const after = await http()
        .get(`/exceptions/${exception.id}`)
        .set('If-None-Match', before.headers.etag)
        .auth(token.auditorSul, { type: 'bearer' })
        .expect(200);
      expect(after.headers.etag).not.toBe(before.headers.etag);
      expect(after.body.status).toBe('CONFIRMED');
    });

    it('o stream SSE não tem ETag', async () => {
      const res = await http()
        .post('/contracts/CT-001/ask')
        .auth(token.auditorSul, { type: 'bearer' })
        .send({ question: 'Qual o saldo?' })
        .buffer(true)
        .parse((response, callback) => {
          response.on('data', () => undefined);
          response.on('end', () => callback(null, null));
        })
        .expect(200);
      expect(res.headers.etag).toBeUndefined();
    });
  });

  describe('decisão humana', () => {
    const decisionTarget = () =>
      prisma.auditException.findFirstOrThrow({ where: { contract: { regional: 'SUL' }, status: 'OPEN' }, orderBy: { id: 'asc' } });

    it('leitor não decide (403)', async () => {
      const exception = await decisionTarget();
      await http()
        .post(`/exceptions/${exception.id}/decisions`)
        .auth(token.viewerSul, { type: 'bearer' })
        .send({ outcome: 'CONFIRMED' })
        .expect(403);
    });

    it('rejeitar sem motivo e comentário responde 400', async () => {
      const exception = await decisionTarget();
      const res = await http()
        .post(`/exceptions/${exception.id}/decisions`)
        .auth(token.auditorSul, { type: 'bearer' })
        .send({ outcome: 'REJECTED' })
        .expect(400);
      expect(res.body.errors).toBeDefined();
    });

    it('rejeição registra o feedback, responde 201 com Location e a segunda decisão é 409', async () => {
      const exception = await decisionTarget();
      const body = { outcome: 'REJECTED', rejectionReason: 'WITHIN_TOLERANCE', comment: 'Diferença dentro da tolerância acordada.' };

      const res = await http()
        .post(`/exceptions/${exception.id}/decisions`)
        .auth(token.auditorSul, { type: 'bearer' })
        .send(body)
        .expect(201);
      expect(res.headers.location).toBe(`/exceptions/${exception.id}/decisions/${res.body.id}`);
      expect(res.body.rejectionReason).toBe('WITHIN_TOLERANCE');

      const stored = await prisma.auditException.findUniqueOrThrow({ where: { id: exception.id } });
      expect(stored.status).toBe('DISMISSED');

      await http()
        .post(`/exceptions/${exception.id}/decisions`)
        .auth(token.auditorSul, { type: 'bearer' })
        .send({ outcome: 'CONFIRMED' })
        .expect(409);
    });
  });

  describe('revisão de eventos propostos pela IA', () => {
    it('nascem pendentes e o auditor aprova uma única vez', async () => {
      const pending = await http()
        .get('/contract-events?status=PENDING_REVIEW')
        .auth(token.auditorNordeste, { type: 'bearer' })
        .expect(200);
      expect(pending.body.data.length).toBeGreaterThan(0);
      expect(pending.body.data.every((e: { origin: string }) => e.origin === 'AI_EXTRACTION')).toBe(true);

      const eventId = pending.body.data[0].id as string;
      await http().patch(`/contract-events/${eventId}`).auth(token.viewerSul, { type: 'bearer' }).send({ status: 'APPROVED' }).expect(403);

      const approved = await http()
        .patch(`/contract-events/${eventId}`)
        .auth(token.auditorNordeste, { type: 'bearer' })
        .send({ status: 'APPROVED', reviewNote: 'Conferido com o termo assinado.' })
        .expect(200);
      expect(approved.body.status).toBe('APPROVED');
      expect(approved.body.audit).toBeDefined();

      await http()
        .patch(`/contract-events/${eventId}`)
        .auth(token.auditorNordeste, { type: 'bearer' })
        .send({ status: 'REJECTED' })
        .expect(409);
    });
  });

  describe('assistente', () => {
    it('responde em streaming citando apenas eventos do contrato', async () => {
      const res = await http()
        .post('/contracts/CT-002/ask')
        .auth(token.auditorSul, { type: 'bearer' })
        .send({ question: 'Até quando o contrato vale?', competencia: '2026-06-15' })
        .buffer(true)
        .parse((response, callback) => {
          let data = '';
          response.on('data', (chunk: Buffer) => (data += chunk.toString('utf8')));
          response.on('end', () => callback(null, data));
        })
        .expect(200);

      const events = parseSse(res.body as string);
      expect(events.at(-1)?.event).toBe('done');
      const text = events
        .filter((e) => e.event === 'chunk')
        .map((e) => e.data.text as string)
        .join('');
      const contract = await prisma.contract.findUniqueOrThrow({ where: { code: 'CT-002' }, include: { events: true } });
      const known = new Set(contract.events.map((e) => e.id));
      for (const [, id] of text.matchAll(/\[evento:([^\]]+)\]/g)) expect(known.has(id)).toBe(true);
    });

    it('pergunta vazia responde 400 antes de abrir o stream', async () => {
      await http().post('/contracts/CT-002/ask').auth(token.auditorSul, { type: 'bearer' }).send({ question: '' }).expect(400);
    });
  });
});
