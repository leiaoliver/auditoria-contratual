import base from './jest.config.js';

/** @type {import('jest').Config} */
const config = {
  ...base,
  roots: ['<rootDir>/test'],
  testRegex: '.*\\.e2e-spec\\.ts$',
  setupFiles: ['<rootDir>/test/env.js'],
  // Os arquivos compartilham o banco de testes: rodam um de cada vez.
  maxWorkers: 1,
};

export default config;
