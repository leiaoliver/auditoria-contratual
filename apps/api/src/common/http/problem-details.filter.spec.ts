import { Controller, Get, INestApplication, NotFoundException } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProblemDetailsFilter } from './problem-details.filter.js';

@Controller('probe')
class ProbeController {
  @Get('not-found')
  notFound() {
    throw new NotFoundException('Contrato não encontrado.');
  }

  @Get('crash')
  crash() {
    throw new Error('segredo interno');
  }
}

describe('ProblemDetailsFilter', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProbeController],
      providers: [{ provide: APP_FILTER, useClass: ProblemDetailsFilter }],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
  });

  afterAll(() => app.close());

  it('responde HttpException como Problem Details', async () => {
    const res = await request(app.getHttpServer()).get('/probe/not-found').expect(404);

    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toEqual({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'Contrato não encontrado.',
      instance: '/probe/not-found',
    });
  });

  it('responde erro inesperado com 500 sem vazar a mensagem interna', async () => {
    const res = await request(app.getHttpServer()).get('/probe/crash').expect(500);

    expect(res.body).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      instance: '/probe/crash',
    });
  });
});
