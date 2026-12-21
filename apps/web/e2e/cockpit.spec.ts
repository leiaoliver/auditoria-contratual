import { expect, test } from "@playwright/test";
import { USERS, exceptionIdOf, login, openException } from "./support";

test("login inválido mostra o erro; válido abre a fila", async ({ page }) => {
  await page.goto("/exceptions");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("E-mail").fill(USERS.auditorSul);
  await page.getByLabel("Senha").fill("errada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  await login(page, USERS.auditorSul);
  await expect(page.getByRole("heading", { name: "Fila de exceções" })).toBeVisible();
  await expect(page.getByText("Regional SUL")).toBeVisible();
});

test("a SUL não vê exceções da NORDESTE, nem pela URL", async ({ page }) => {
  await login(page, USERS.auditorSul);
  const queue = page.getByRole("complementary", { name: "Fila" });
  await queue.getByRole("link", { name: "Todas" }).click();
  await expect(queue.getByText("CT-001").first()).toBeVisible();
  for (const code of ["CT-003", "CT-004", "CT-007", "CT-008"]) await expect(queue.getByText(code)).toHaveCount(0);

  await page.goto(`/exceptions/${await exceptionIdOf("CT-007")}`);
  await expect(page.getByRole("heading", { name: "Não encontrado nesta regional" })).toBeVisible();
});

test("cálculo e cláusula aparecem antes da minuta terminar", async ({ page }) => {
  await login(page, USERS.auditorSul);
  await openException(page, /B-001-01/);

  const draft = page.getByRole("region", { name: "Minuta de notificação" });
  // A IA simulada leva 5,5 s: nesse intervalo os dados financeiros já estão na tela.
  await expect(draft.getByRole("status")).toHaveText(/Consultando a IA|Gerando a minuta/);
  await expect(page.getByRole("region", { name: "Memória de cálculo" })).toContainText("+R$ 125,00");
  await expect(page.getByRole("region", { name: "Cláusula literal" })).toBeVisible();
  await expect(draft.getByRole("button", { name: "Aprovar e Notificar" })).toBeDisabled();

  await expect(draft.getByRole("status")).toHaveText("Rascunho gerado por IA", { timeout: 20_000 });
  await expect(draft.getByLabel("Texto da minuta")).toHaveValue(/Assunto: Divergência apurada/);
  await expect(draft.getByRole("button", { name: "Aprovar e Notificar" })).toBeEnabled();
});

test("rejeitar exige motivo e comentário e descarta o alerta", async ({ page }) => {
  await login(page, USERS.auditorSul);
  await openException(page, /B-001-02/);

  await page.getByRole("button", { name: "Rejeitar Alerta" }).click();
  const dialog = page.getByRole("dialog", { name: "Rejeitar alerta" });
  await dialog.getByRole("button", { name: "Confirmar rejeição" }).click();
  await expect(dialog.getByText("Escolha o motivo da rejeição.")).toBeVisible();
  await expect(dialog.getByText("Explique o motivo em ao menos 10 caracteres.")).toBeVisible();

  await dialog.getByLabel("Motivo").selectOption("WITHIN_TOLERANCE");
  await dialog.getByLabel("Comentário").fill("Cobrança a menor, dentro da tolerância acordada.");
  await dialog.getByRole("button", { name: "Confirmar rejeição" }).click();

  const record = page.getByRole("region", { name: "Decisão registrada" });
  await expect(record).toContainText("Dentro da tolerância acordada");
  await expect(record).toContainText("Cobrança a menor, dentro da tolerância acordada.");
  await expect(page.getByRole("region", { name: "Fila de exceções" }).getByText("B-001-02")).toHaveCount(0);
});

test("o perfil de leitura não vê as ações de decisão", async ({ page }) => {
  await login(page, USERS.viewerSul);
  await openException(page, /B-001-01/);
  await expect(page.getByText("Perfil somente leitura: a decisão cabe a um auditor.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Aprovar e Notificar" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Rejeitar Alerta" })).toHaveCount(0);
});

test("trocar a competência muda a versão destacada", async ({ page }) => {
  await login(page, USERS.auditorSul);
  await openException(page, /B-001-01/);

  const versions = page.getByRole("list", { name: "Versões do contrato" });
  const current = versions.locator('[aria-current="true"]');
  await expect(current).toContainText("Contrato original");
  await expect(current).toContainText("100.0000");

  await page.getByLabel("Competência").fill("2025-06-15");
  await page.getByRole("button", { name: "Aplicar" }).click();
  await expect(page).toHaveURL(/competencia=2025-06-15/);
  await expect(current).toContainText("Aditivo nº 1 (LPU)");
  await expect(current).toContainText("112.5000");
  await expect(page.getByLabel("Resolução temporal")).toContainText("Em 15/06/2025");
});

test("o Q&A responde em streaming citando o evento", async ({ page }) => {
  await login(page, USERS.auditorSul);
  await openException(page, /B-001-01/);

  await page.getByRole("button", { name: "Perguntar ao contrato" }).click();
  const drawer = page.getByRole("dialog", { name: /Perguntar ao contrato/ });
  await drawer.getByLabel("Pergunta").fill("Qual o saldo disponível do contrato?");
  await drawer.getByRole("button", { name: "Perguntar", exact: true }).click();

  await expect(drawer.getByRole("status")).toHaveText(/Consultando o contrato|Respondendo/);
  await expect(drawer.getByRole("status")).toContainText("Resposta gerada por IA", { timeout: 20_000 });
  await expect(drawer.locator("cite").first()).toBeVisible();
  await expect(drawer).toContainText("saldo disponível");
});

test("a NORDESTE aprova a suspensão do CT-003 e a exceção do B-003-02 entra na fila", async ({ page }) => {
  await login(page, USERS.auditorNordeste);
  const queue = page.getByRole("complementary", { name: "Fila" });
  await expect(queue.getByText(/B-003-02/)).toHaveCount(0);

  await page.getByRole("link", { name: "Revisão de eventos" }).click();
  const suspension = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Suspensão" }) });
  await suspension.getByLabel(/Nota da revisão/).fill("Conferido com o termo assinado.");
  await suspension.getByRole("button", { name: "Aprovar evento" }).click();
  await expect(page.getByRole("status")).toContainText("Evento aprovado. Reauditoria: 1 exceção(ões) nova(s)");

  await page.getByRole("link", { name: "Fila de exceções" }).click();
  await expect(queue.getByText(/B-003-02/)).toBeVisible();
});
