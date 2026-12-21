import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { TEST_DATABASE_URL } from "../playwright.config";

const API_DIR = join(__dirname, "..", "..", "api");

/**
 * Deixa o banco de testes no estado do seed processado: limpa o core, recarrega
 * a origem e os usuários e roda o pipeline (ingestão, extração simulada e auditoria).
 */
export default async function globalSetup() {
  const database = new URL(TEST_DATABASE_URL).pathname;
  if (!database.endsWith("_test")) throw new Error(`Recusei limpar ${database}: não é um banco de testes.`);

  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'core' AND tablename <> '_prisma_migrations'",
    );
    if (rows.length) await client.query(`TRUNCATE ${rows.map((r) => `core."${r.tablename}"`).join(", ")} CASCADE`);
    const seedDir = join(API_DIR, "prisma", "seed");
    for (const file of readdirSync(seedDir).filter((f) => f.endsWith(".sql")).sort()) {
      await client.query(readFileSync(join(seedDir, file), "utf8"));
    }
  } finally {
    await client.end();
  }

  execFileSync(process.execPath, ["dist/cli.js", "2026-12-21"], {
    cwd: API_DIR,
    stdio: "ignore",
    env: {
      ...process.env,
      NODE_ENV: "test",
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: "segredo-dos-testes-e2e-com-mais-de-32-caracteres",
      AI_PROVIDER: "mock",
      MOCK_AI_STREAM_MS: "0",
    },
  });
}
