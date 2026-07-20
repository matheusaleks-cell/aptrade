import "dotenv/config";
import { execSync } from "node:child_process";
import { existsSync, unlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { E2E_ADMIN_TOTP_SECRET } from "../e2e/constants.js";

// Banco dedicado aos testes E2E (Playwright) — nunca toca dev.db. Recriado do zero a
// cada execucao para garantir um estado previsivel para os 5 fluxos criticos do plano.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, "..", "e2e.db");

for (const p of [dbPath, `${dbPath}-journal`]) {
  if (existsSync(p)) unlinkSync(p);
}

execSync("npx prisma db push --accept-data-loss", {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: `file:${dbPath}` },
});

const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
const prisma = new PrismaClient({ adapter });

const TINY_PDF_BASE64 =
  "data:application/pdf;base64,JVBERi0xLjEKJcKlwrHDqwoKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCgoyIDAgb2JqCjw8IC9UeXBlIC9QYWdlcyAvS2lkcyBbMyAwIFJdIC9Db3VudCAxID4+CmVuZG9iagoKMyAwIG9iago8PCAvVHlwZSAvUGFnZSAvUGFyZW50IDIgMCBSIC9NZWRpYUJveCBbMCAwIDMwMCAxNDRdID4+CmVuZG9iagoKdHJhaWxlcgo8PCAvUm9vdCAxIDAgUiAvU2l6ZSA0ID4+Cg==";

async function main() {
  const adminPassword = await bcrypt.hash("Admin123!", 10);
  const investorPassword = await bcrypt.hash("Teste123!", 10);

  await prisma.user.create({
    data: {
      name: "Admin E2E",
      email: "e2e-admin@aptrade.test",
      password: adminPassword,
      role: "ADMIN",
      approved: true,
      // 2FA ja configurado (obrigatorio para ADMIN — ver src/proxy.ts) para que o
      // fluxo de login E2E possa completar a segunda etapa com um codigo TOTP valido.
      totpEnabled: true,
      totpSecret: E2E_ADMIN_TOTP_SECRET,
    },
  });

  const investor = await prisma.user.create({
    data: {
      name: "Investidor E2E",
      email: "e2e-investor@aptrade.test",
      password: investorPassword,
      role: "INVESTOR",
      cpfCnpj: "111.444.777-35",
      approved: true,
      pixKey: "e2e-investor@aptrade.test",
      bankName: "Banco de Testes",
      bankAgency: "0001",
      bankAccount: "12345-6",
      // Perfil ARROJADO evita o aviso de risco incompatível (Fase 6.3) durante o
      // teste E2E de aporte, que testa o fluxo de PIX, não o de suitability.
      suitabilityResult: "ARROJADO",
      // Investidor qualificado: os outros cenários seedados (contrato/saque/ciclo) já
      // somam R$ 25.000 investidos no ano, acima do teto padrão de R$ 20.000 da CVM —
      // sem isso, o teste de aporte ficaria bloqueado por limite excedido. O limite
      // CVM em si já é validado pelos testes de integração (src/lib/__tests__).
      isQualifiedInvestor: true,
      suitabilityFilledAt: new Date(),
    },
  });

  // ---- Cenario 1: Oportunidade aberta para o fluxo de aporte + PIX ----
  const projectOpportunity = await prisma.fundingProject.create({
    data: {
      name: "Projeto E2E - Oportunidade",
      description: "Projeto usado no teste de aporte end-to-end.",
      productCategory: "Eletrônicos",
      status: "ACTIVE",
    },
  });
  await prisma.fundingOperation.create({
    data: {
      operationCode: "E2E-OP-APORTE",
      projectId: projectOpportunity.id,
      totalAmount: 100000,
      fundedAmount: 0,
      minInvestment: 100,
      status: "OPEN",
      openDate: new Date(),
    },
  });

  // ---- Cenario 2: Investimento pendente de assinatura de contrato ----
  const projectContract = await prisma.fundingProject.create({
    data: {
      name: "Projeto E2E - Contrato",
      productCategory: "Eletrônicos",
      status: "ACTIVE",
    },
  });
  const operationContract = await prisma.fundingOperation.create({
    data: {
      operationCode: "E2E-OP-CONTRATO",
      projectId: projectContract.id,
      totalAmount: 50000,
      fundedAmount: 5000,
      minInvestment: 100,
      status: "FUNDING",
      openDate: new Date(),
    },
  });
  const investmentForContract = await prisma.investment.create({
    data: {
      userId: investor.id,
      operationId: operationContract.id,
      amount: 5000,
      status: "CONFIRMED",
    },
  });
  const contractDoc = await prisma.document.create({
    data: {
      name: "Contrato E2E",
      type: "PDF",
      category: "Contrato",
      base64Data: TINY_PDF_BASE64,
      userId: investor.id,
      operationId: operationContract.id,
    },
  });
  await prisma.investment.update({
    where: { id: investmentForContract.id },
    data: { contractUrl: contractDoc.id },
  });

  // ---- Cenario 3: Retorno liquidado disponivel para solicitar saque ----
  const projectWithdrawal = await prisma.fundingProject.create({
    data: {
      name: "Projeto E2E - Saque",
      productCategory: "Eletrônicos",
      status: "ACTIVE",
    },
  });
  const operationWithdrawal = await prisma.fundingOperation.create({
    data: {
      operationCode: "E2E-OP-SAQUE",
      projectId: projectWithdrawal.id,
      totalAmount: 20000,
      fundedAmount: 10000,
      minInvestment: 100,
      status: "SETTLED",
      openDate: new Date(),
      closeDate: new Date(),
    },
  });
  await prisma.investment.create({
    data: {
      userId: investor.id,
      operationId: operationWithdrawal.id,
      amount: 10000,
      status: "SETTLED",
      grossReturn: 1200,
      irAmount: 180,
      netReturn: 1020,
    },
  });

  // ---- Cenario 4: Operacao com lote pronto para registrar venda e fechar ciclo ----
  const projectCycle = await prisma.fundingProject.create({
    data: {
      name: "Projeto E2E - Ciclo",
      productCategory: "Eletrônicos",
      profitSplitPct: 0.5,
      status: "ACTIVE",
    },
  });
  const operationCycle = await prisma.fundingOperation.create({
    data: {
      operationCode: "E2E-OP-CICLO",
      projectId: projectCycle.id,
      totalAmount: 30000,
      fundedAmount: 30000,
      minInvestment: 100,
      status: "IN_PROGRESS",
      openDate: new Date(),
    },
  });
  await prisma.investment.create({
    data: {
      userId: investor.id,
      operationId: operationCycle.id,
      amount: 10000,
      status: "CONFIRMED",
    },
  });
  await prisma.importLot.create({
    data: {
      batchCode: "E2E-LOT-001",
      operationId: operationCycle.id,
      quantityItems: 100,
      totalCostNationalized: 10000,
      status: "DISPONIVEL",
    },
  });

  console.log("Seed E2E concluído:", {
    admin: "e2e-admin@aptrade.test / Admin123!",
    investor: "e2e-investor@aptrade.test / Teste123!",
  });
}

main()
  .catch((err) => {
    console.error("Erro ao popular banco E2E:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
