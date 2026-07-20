import { test, expect } from "@playwright/test";
import { loginAsInvestor, loginAsAdmin } from "./helpers";

test("fluxo completo de saque: solicitação -> aprovação -> pagamento", async ({ page }) => {
  await loginAsInvestor(page);

  await page.goto("/investidor/saques");
  await page.getByPlaceholder("0,00").fill("100,00");
  await page.getByRole("button", { name: "Solicitar Saque" }).click();
  await expect(page.getByText("Solicitação de saque enviada!")).toBeVisible({ timeout: 15_000 });

  await loginAsAdmin(page);
  await page.goto("/admin/saques");
  await expect(page.getByTitle("Aprovar")).toBeVisible();
  await page.getByTitle("Aprovar").click();
  await expect(page.getByText("Saque aprovado!")).toBeVisible({ timeout: 15_000 });

  await expect(page.getByTitle("Marcar como pago")).toBeVisible({ timeout: 15_000 });
  await page.getByTitle("Marcar como pago").click();
  await expect(page.getByText("Saque marcado como pago!")).toBeVisible({ timeout: 15_000 });
});
