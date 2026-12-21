import { expect, type Page } from "@playwright/test";
import pg from "pg";
import { TEST_DATABASE_URL } from "../playwright.config";

export const USERS = {
  auditorSul: "auditora.sul@auditoria.local",
  viewerSul: "leitor.sul@auditoria.local",
  auditorNordeste: "auditor.nordeste@auditoria.local",
} as const;

export async function login(page: Page, email: string, password = "senha123") {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/exceptions$/);
}

/** Abre o workspace da exceção pelo boletim ou documento mostrado na fila. */
export async function openException(page: Page, source: RegExp) {
  await page.getByRole("complementary", { name: "Fila" }).getByRole("link", { name: source }).click();
  await expect(page.getByRole("heading", { name: "Memória de cálculo" })).toBeVisible();
}

/** Id de uma exceção direto do banco, para tentar acessá-la pela URL. */
export async function exceptionIdOf(contractCode: string): Promise<string> {
  const client = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query<{ id: string }>(
      `SELECT e.id FROM core.audit_exceptions e JOIN core.contracts c ON c.id = e.contract_id WHERE c.code = $1 LIMIT 1`,
      [contractCode],
    );
    if (!rows[0]) throw new Error(`Sem exceção para ${contractCode}`);
    return rows[0].id;
  } finally {
    await client.end();
  }
}
