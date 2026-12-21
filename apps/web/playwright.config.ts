import { defineConfig, devices } from "@playwright/test";

/**
 * E2E do cockpit contra a API real, no banco auditoria_test (o globalSetup o
 * limpa e reprocessa). Portas próprias para não colidir com o `pnpm dev`.
 * A IA é a simulada, com a latência de 5,5 s pedida no desafio.
 */
const API_PORT = 3101;
const WEB_PORT = 3100;
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://auditoria:auditoria@localhost:5432/auditoria_test";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  // Os cenários decidem exceções e aprovam eventos no mesmo banco: em série.
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: "pt-BR",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } }],
  webServer: [
    {
      command: "node dist/main.js",
      cwd: "../api",
      url: `http://localhost:${API_PORT}/health`,
      reuseExistingServer: false,
      env: {
        NODE_ENV: "test",
        PORT: String(API_PORT),
        DATABASE_URL: TEST_DATABASE_URL,
        JWT_SECRET: "segredo-dos-testes-e2e-com-mais-de-32-caracteres",
        AI_PROVIDER: "mock",
        MOCK_AI_STREAM_MS: "5500",
      },
    },
    {
      command: `pnpm exec next build && pnpm exec next start -p ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}/login`,
      reuseExistingServer: false,
      timeout: 240_000,
      env: { API_URL: `http://localhost:${API_PORT}` },
    },
  ],
});
