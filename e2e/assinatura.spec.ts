import { test, expect } from "@playwright/test";
import { loginAsInvestor, INVESTOR } from "./helpers";

test("investidor assina contrato eletronicamente (aceite + senha, sem upload)", async ({ page }) => {
  await loginAsInvestor(page);

  await page.goto("/investidor/portfolio");
  // Navega pelo href extraído em vez de clicar — mais robusto contra hidratação/
  // sobreposição de elementos do que um .click() no link do card.
  const href = await page.getByRole("link", { name: /E2E-OP-CONTRATO/ }).first().getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!);
  await expect(page).toHaveURL(/\/investidor\/portfolio\//);

  await page.getByRole("button", { name: "Assinar" }).click();

  // Checkbox real é sr-only — clicamos no texto do label (ver aporte.spec.ts).
  await page.getByText(/Li e concordo com os termos/).click();
  await page.getByPlaceholder("Sua senha de acesso").fill(INVESTOR.password);
  await page.getByRole("button", { name: "Confirmar Assinatura" }).click();

  await expect(page.getByText("Contrato assinado com sucesso!")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Contrato Assinado Eletronicamente")).toBeVisible({ timeout: 15_000 });
});
