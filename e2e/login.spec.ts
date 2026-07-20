import { test, expect } from "@playwright/test";
import { loginAsInvestor } from "./helpers";

test("investidor consegue logar e ver o dashboard", async ({ page }) => {
  await loginAsInvestor(page);
  await expect(page).toHaveURL(/\/investidor$/);
  await expect(page.locator("body")).not.toContainText("E-mail ou senha inválidos");
});

test("credenciais invalidas mostram erro e nao autenticam", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill("nao-existe@aptrade.test");
  await page.locator('input[name="password"]').fill("senhaerrada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("E-mail ou senha inválidos")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});
