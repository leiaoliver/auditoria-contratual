import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { setupSwagger } from '../src/swagger.js';

describe('API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    setupSwagger(app);
    await app.init();
  });

  afterAll(() => app.close());

  it('GET /health responde 200 sem cache', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.body).toEqual({ status: 'ok' });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('GET /docs-json publica o documento OpenAPI com o formato de erro', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);

    expect(res.body.info.title).toBe('Auditoria Contratual');
    expect(res.body.paths).toHaveProperty('/health');
    expect(res.body.paths).toHaveProperty(['/contracts/{code}/timeline']);
    expect(res.body.paths).toHaveProperty(['/exceptions/{id}/decisions']);
    expect(res.body.paths['/exceptions'].get.security).toEqual([{ bearer: [] }]);
    expect(res.body.components.securitySchemes.bearer.scheme).toBe('bearer');
    expect(res.body.components.schemas).toHaveProperty('ProblemDetails');
  });

  it('toda operação documenta o corpo da resposta de sucesso', async () => {
    const res = await request(app.getHttpServer()).get('/docs-json').expect(200);
    const undocumented: string[] = [];

    for (const [path, operations] of Object.entries<Record<string, { responses: Record<string, { content?: unknown }> }>>(
      res.body.paths,
    )) {
      for (const [method, operation] of Object.entries(operations)) {
        const success = Object.entries(operation.responses).find(([status]) => status.startsWith('2'));
        if (!success?.[1].content) undocumented.push(`${method.toUpperCase()} ${path}`);
      }
    }
    expect(undocumented).toEqual([]);
  });

  it('rota inexistente responde 404 em Problem Details', async () => {
    const res = await request(app.getHttpServer()).get('/nao-existe').expect(404);

    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body.status).toBe(404);
  });
});
