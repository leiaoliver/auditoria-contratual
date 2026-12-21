// Ambiente dos testes e2e: banco auditoria_test (nunca o de desenvolvimento),
// IA simulada e streaming curto. As variáveis do processo têm precedência
// sobre o .env no ConfigModule.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://auditoria:auditoria@localhost:5432/auditoria_test';
process.env.JWT_SECRET = 'segredo-dos-testes-e2e-com-mais-de-32-caracteres';
process.env.AI_PROVIDER = 'mock';
process.env.MOCK_AI_STREAM_MS = '200';
