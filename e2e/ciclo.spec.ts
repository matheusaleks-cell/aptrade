import { test, expect } from "@playwright/test";
import { loginAsAdmin, loginAsInvestor } from "./helpers";

test("fechamento de ciclo reflete no portfólio do investidor", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/admin/operacoes");

  // Sobe do heading do código da operação até o ancestral mais próximo que também
  // contém o botão "Ciclos de Venda" — evita depender da lista exata de classes
  // Tailwind do card.
  const heading = page.getByRole("heading", { name: "E2E-OP-CICLO" });
  const card = heading.locator("xpath=ancestor::div[.//button[contains(., 'Ciclos de Venda')]][1]");
  await expect(card).toBeVisible();

  await card.getByRole("button", { name: "Ciclos de Venda" }).click();

  const form = card.locator("form");
  await expect(form).toBeVisible({ timeout: 10_000 });

  await form.locator("select").selectOption({ index: 1 }); // único lote disponível (E2E-LOT-001)
  const formInputs = form.locator("input");
  await formInputs.nth(0).fill("Comprador E2E"); // Comprador
  await formInputs.nth(1).fill("50"); // Qtd
  await formInputs.nth(2).fill("15000"); // Preço Unit. (CurrencyInput em centavos -> R$ 150,00)
  await formInputs.nth(3).fill("2026-07-10"); // Data da venda

  await card.getByRole("button", { name: "Registrar Venda" }).click();
  await expect(page.getByText("Venda registrada e ciclo atualizado.")).toBeVisible({ timeout: 15_000 });

  await card.getByRole("button", { name: "Fechar Ciclo" }).click();
  await expect(page.getByText("Ciclo fechado. Distribuição consolidada.")).toBeVisible({ timeout: 15_000 });

  // Reflexo no portfólio do investidor: a timeline de ciclos da operação mostra o
  // ciclo recém-fechado com a distribuição de lucro consolidada.
  await loginAsInvestor(page);
  await page.goto("/investidor/portfolio");
  const href = await page.getByRole("link", { name: /E2E-OP-CICLO/ }).first().getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto(href!);
  await expect(page).toHaveURL(/\/investidor\/portfolio\//);

  await expect(page.getByText("Ciclo 1")).toBeVisible();
  await expect(page.getByText("Finalizado")).toBeVisible();
});
