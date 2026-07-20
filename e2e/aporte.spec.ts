import { test, expect } from "@playwright/test";
import { loginAsInvestor, loginAsAdmin } from "./helpers";

test("fluxo completo de aporte: oportunidade -> PIX -> confirmação pelo admin", async ({ page }) => {
  await loginAsInvestor(page);

  await page.goto("/investidor/oportunidades");
  // O código da operação fica num texto estático dentro do card; o link real de
  // navegação é o botão "Investir" mais adiante no mesmo card — subimos até o
  // ancestral mais próximo que contém esse link e navegamos pelo href extraído
  // (mais robusto que localizar/clicar o texto direto).
  const codeText = page.locator("p", { hasText: "E2E-OP-APORTE" });
  const card = codeText.locator("xpath=ancestor::div[.//a[contains(., 'Investir')]][1]");
  const href = await card.getByRole("link", { name: /Investir/ }).getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!);

  await page.getByPlaceholder("0,00").fill("500,00");
  // O checkbox real é sr-only (visualmente oculto) dentro do <label> — clicar no
  // texto do label alterna o input associado sem tentar interagir com o elemento
  // escondido diretamente (o que o .check() faria, sendo bloqueado pelo próprio label).
  await page.getByText(/Declaro que li e aceito/).click();
  await page.getByRole("button", { name: /Confirmar Aporte/ }).click();

  await expect(page.getByText("Aporte Registrado!")).toBeVisible({ timeout: 15_000 });
  // O PIX estático (Fase 4) deve vir junto no aporte pré-registrado.
  await expect(page.getByRole("img", { name: /QR Code PIX/i })).toBeVisible();
  await expect(page.getByText("Copiar Código PIX")).toBeVisible();

  // Admin confirma o aporte pendente
  await loginAsAdmin(page);
  await page.goto("/admin/aportes");
  await expect(page.getByTitle("Confirmar aporte")).toBeVisible();
  await page.getByTitle("Confirmar aporte").click();
  await expect(page.getByTitle("Confirmar aporte")).toHaveCount(0, { timeout: 15_000 });
});
