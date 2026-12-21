import { validateEnv } from './env.js';

describe('validateEnv', () => {
  const DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
  const JWT_SECRET = 'x'.repeat(32);
  const required = { DATABASE_URL, JWT_SECRET };

  it('aplica os valores padrão', () => {
    expect(validateEnv(required)).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3001,
      SLA_TARGET_PCT: 98,
      BULLETIN_TOLERANCE_DAYS: 30,
      AI_PROVIDER: 'mock',
    });
  });

  it('exige JWT_SECRET longo', () => {
    expect(() => validateEnv({ DATABASE_URL, JWT_SECRET: 'curto' })).toThrow(/JWT_SECRET/);
  });

  it('converte PORT de texto para número', () => {
    expect(validateEnv({ ...required, PORT: '4000' }).PORT).toBe(4000);
  });

  it('recusa configuração inválida com o nome da variável', () => {
    expect(() => validateEnv({ ...required, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('exige DATABASE_URL do PostgreSQL', () => {
    expect(() => validateEnv({ JWT_SECRET })).toThrow(/DATABASE_URL/);
    expect(() => validateEnv({ JWT_SECRET, DATABASE_URL: 'mysql://localhost/db' })).toThrow(/DATABASE_URL/);
  });
});
