import { type Page, expect } from "@playwright/test";
import { authenticator } from "otplib";
import { E2E_ADMIN_TOTP_SECRET } from "./constants";

export const INVESTOR = { email: "e2e-investor@aptrade.test", password: "Teste123!" };
export const ADMIN = { email: "e2e-admin@aptrade.test", password: "Admin123!" };

export async function loginAsInvestor(page: Page) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(INVESTOR.email);
  await page.locator('input[name="password"]').fill(INVESTOR.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  // Ancorado no fim da URL para nao confundir com sub-rotas (ex.: nao deve casar com
  // uma eventual /investidor/login).
  await expect(page).toHaveURL(/\/investidor\/?$/, { timeout: 15_000 });
}

export async function loginAsAdmin(page: Page) {
  await page.goto("/admin/login");
  await page.locator('input[name="email"]').fill(ADMIN.email);
  await page.locator('input[name="password"]').fill(ADMIN.password);
  await page.getByRole("button", { name: "LOGIN" }).click();

  // 2FA e obrigatorio para ADMIN (ver src/proxy.ts) — o admin de teste ja nasce com
  // TOTP configurado, entao completamos a segunda etapa com um codigo valido gerado
  // a partir do mesmo segredo usado no seed.
  await expect(page.locator('input[name="totpCode"]')).toBeVisible({ timeout: 15_000 });
  const code = authenticator.generate(E2E_ADMIN_TOTP_SECRET);
  await page.locator('input[name="totpCode"]').fill(code);
  await page.getByRole("button", { name: "CONFIRMAR CÓDIGO" }).click();

  // Ancorado: precisa ser exatamente /admin (dashboard), nao /admin/login (o que
  // aconteceria silenciosamente se o codigo TOTP fosse rejeitado e a pagina voltasse
  // para o formulario de login, ja que "/admin/login" tambem contem a substring
  // "/admin/").
  await expect(page).toHaveURL(/\/admin\/?$/, { timeout: 15_000 });
}
