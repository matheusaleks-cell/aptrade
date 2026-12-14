import { vi, describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { execSync } from "child_process";
import { join } from "path";
import { existsSync, unlinkSync } from "fs";

// Definir a env var do banco de teste ANTES de importar o client Prisma
const dbPath = join(process.cwd(), "test.db");
process.env.DATABASE_URL = `file:${dbPath}`;

// Configurar mock da sessão mutável
let mockSession: any = null;

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    getSession: () => Promise.resolve(mockSession),
  };
});

vi.mock("next/cache", () => ({
  revalidatePath: () => {},
  revalidateTag: () => {},
}));


// Importar as dependências reais
import { prisma } from "../prisma";
import {
  getContractDocument,
  uploadContractForInvestor,
  createInvestment,
  confirmInvestment,
  requestInvestmentCancellation,
  createWithdrawalRequest,
  createOwnerWithdrawalRequest,
} from "../actions";
import { registerCycleSale, deleteCycleSale, closeCycle } from "../actions-cycles";
import { updateSimulationStatus } from "../actions-simulations";
import { getSimulationProposalPdf } from "../actions-pdf-export";
import { updateLotStatus } from "../actions-import-lots";
import { getRecentTransactions } from "../actions-financial";
import {
  upsertCategoryMapping,
  deleteCategoryMapping,
  getMarketTrendsForInvestor,
  getMarketTrendsForOwner,
  getCategoryTrendHistory,
} from "../actions-market-trends";


describe("Testes de Integração - Ações de Contrato e Segurança (Fase 0)", () => {
  beforeAll(async () => {
    // Apaga banco de teste antigo se existir
    if (existsSync(dbPath)) {
      try {
        unlinkSync(dbPath);
      } catch (e) {}
    }

    // Inicializa a estrutura do banco usando db push
    console.log("Inicializando banco de teste SQLite em memoria/arquivo local...");
    execSync("npx prisma db push --accept-data-loss", { stdio: "inherit" });
  }, 30000);
  // A limpeza do test.db fica no afterAll de nível superior (fim do arquivo):
  // os demais blocos "describe" usam o mesmo banco criado aqui.

  beforeEach(async () => {
    mockSession = null;
    // Limpa tabelas relevantes antes de cada teste
    await prisma.document.deleteMany();
    await prisma.investment.deleteMany();
    await prisma.fundingOperation.deleteMany();
    await prisma.fundingProject.deleteMany();
    await prisma.user.deleteMany();
  });

  it("deve bloquear getContractDocument se o usuário não estiver autenticado", async () => {
    mockSession = null;
    const res = await getContractDocument("some-doc-id");
    expect(res.error).toBe("Não autorizado.");
  });

  it("deve permitir getContractDocument se o usuário for ADMIN", async () => {
    // 1. Criar dados de teste
    const investor = await prisma.user.create({
      data: {
        id: "investor-1",
        email: "investor@example.com",
        name: "Investidor de Teste",
        password: "hashed",
        role: "INVESTOR",
      },
    });

    const doc = await prisma.document.create({
      data: {
        id: "contract-1",
        name: "Contrato de Teste",
        type: "PDF",
        category: "Contrato",
        base64Data: "BASE64DATA_TEST",
        userId: investor.id,
      },
    });

    // 2. Simular sessão de ADMIN
    mockSession = {
      id: "admin-1",
      email: "admin@example.com",
      name: "Admin de Teste",
      role: "ADMIN",
      approved: true,
    };

    const res = await getContractDocument("contract-1");
    expect(res.success).toBe(true);
    expect(res.data?.base64Data).toBe("BASE64DATA_TEST");
  });

  it("deve permitir getContractDocument se o usuário for o INVESTOR dono do contrato", async () => {
    const investor = await prisma.user.create({
      data: {
        id: "investor-1",
        email: "investor@example.com",
        name: "Investidor de Teste",
        password: "hashed",
        role: "INVESTOR",
      },
    });

    await prisma.document.create({
      data: {
        id: "contract-1",
        name: "Contrato de Teste",
        type: "PDF",
        category: "Contrato",
        base64Data: "BASE64DATA_TEST",
        userId: investor.id,
      },
    });

    // Simular sessão do próprio Investidor
    mockSession = {
      id: investor.id,
      email: investor.email,
      name: investor.name,
      role: "INVESTOR",
      approved: true,
    };

    const res = await getContractDocument("contract-1");
    expect(res.success).toBe(true);
    expect(res.data?.base64Data).toBe("BASE64DATA_TEST");
  });

  it("deve negar getContractDocument se for outro INVESTOR tentando ler", async () => {
    const investorDono = await prisma.user.create({
      data: {
        id: "investor-dono",
        email: "dono@example.com",
        name: "Dono",
        password: "hashed",
        role: "INVESTOR",
      },
    });

    const outroInvestor = await prisma.user.create({
      data: {
        id: "investor-outro",
        email: "outro@example.com",
        name: "Outro",
        password: "hashed",
        role: "INVESTOR",
      },
    });

    await prisma.document.create({
      data: {
        id: "contract-1",
        name: "Contrato",
        type: "PDF",
        category: "Contrato",
        base64Data: "SECRET_DATA",
        userId: investorDono.id,
      },
    });

    // Simular sessão do outro Investidor
    mockSession = {
      id: outroInvestor.id,
      email: outroInvestor.email,
      name: outroInvestor.name,
      role: "INVESTOR",
      approved: true,
    };

    const res = await getContractDocument("contract-1");
    expect(res.error).toBe("Sem permissão.");
  });

  it("deve negar getContractDocument se for um PROJECT_OWNER tentando ler contrato de terceiros", async () => {
    const investor = await prisma.user.create({
      data: {
        id: "investor-dono",
        email: "dono@example.com",
        name: "Dono",
        password: "hashed",
        role: "INVESTOR",
      },
    });

    const projectOwner = await prisma.user.create({
      data: {
        id: "owner-1",
        email: "owner@example.com",
        name: "Dono do Projeto",
        password: "hashed",
        role: "PROJECT_OWNER",
      },
    });

    await prisma.document.create({
      data: {
        id: "contract-1",
        name: "Contrato",
        type: "PDF",
        category: "Contrato",
        base64Data: "SECRET_DATA",
        userId: investor.id,
      },
    });

    // Simular sessão do Dono de Projeto (que não é o dono do contrato)
    mockSession = {
      id: projectOwner.id,
      email: projectOwner.email,
      name: projectOwner.name,
      role: "PROJECT_OWNER",
      approved: true,
    };

    const res = await getContractDocument("contract-1");
    expect(res.error).toBe("Sem permissão.");
  });
});

describe("Testes de Integração - Negócios, CVM e Suitability (Fases 5 e 6)", () => {
  let investorId: string;
  let operationId: string;

  beforeEach(async () => {
    // Configura dados básicos de teste
    const investor = await prisma.user.create({
      data: {
        id: "test-investor-cvm",
        email: "investor-cvm@example.com",
        name: "Investidor Teste",
        password: "hashed",
        role: "INVESTOR",
        approved: true,
        suitabilityResult: "CONSERVADOR",
      },
    });
    investorId = investor.id;

    const project = await prisma.fundingProject.create({
      data: {
        id: "proj-test",
        name: "Projeto Teste Risco ALTO",
        description: "Desc",
        riskLevel: "ALTO",
        productCategory: "Eletrônicos",
      },
    });

    const operation = await prisma.fundingOperation.create({
      data: {
        id: "op-test",
        operationCode: "OP-TEST-01",
        projectId: project.id,
        totalAmount: 100000,
        fundedAmount: 0,
        minInvestment: 1000,
        status: "OPEN",
      },
    });
    operationId = operation.id;

    // Configura SystemConfig padrão
    const existingConfig = await prisma.systemConfig.findFirst();
    if (!existingConfig) {
      await prisma.systemConfig.create({
        data: {
          cvmLimit: 20000,
          salesTaxRate: 0.1,
          opExRate: 0.05,
        },
      });
    }
  });

  afterEach(async () => {
    await prisma.investment.deleteMany();
    await prisma.fundingOperation.deleteMany();
    await prisma.fundingProject.deleteMany();
    await prisma.user.deleteMany();
  });

  it("deve barrar aporte de investidor de varejo que ultrapassa limite anual de R$ 20k", async () => {
    mockSession = {
      id: investorId,
      email: "investor-cvm@example.com",
      name: "Investidor Teste",
      role: "INVESTOR",
      approved: true,
    };

    // Tenta investir R$ 21.000 (acima do limite)
    const res = await createInvestment({
      operationId,
      amount: 21000,
      acceptRiskWarning: true,
    });
    console.log("RESULT 1:", JSON.stringify(res));
    expect(res.data?.error).toContain("Limite CVM excedido");
  });

  it("deve permitir aporte de investidor qualificado acima do limite de R$ 20k", async () => {
    await prisma.user.update({
      where: { id: investorId },
      data: { isQualifiedInvestor: true },
    });

    mockSession = {
      id: investorId,
      email: "investor-cvm@example.com",
      name: "Investidor Teste",
      role: "INVESTOR",
      approved: true,
    };

    const res = await createInvestment({
      operationId,
      amount: 30000,
      acceptRiskWarning: true,
    });
    console.log("RESULT 2:", JSON.stringify(res));
    expect(res.data?.error).toBeUndefined();
    expect(res.data?.data?.investmentId).toBeDefined();
  });

  it("deve retornar aviso de risco incompatível se investidor conservador tenta investir em projeto ALTO", async () => {
    mockSession = {
      id: investorId,
      email: "investor-cvm@example.com",
      name: "Investidor Teste",
      role: "INVESTOR",
      approved: true,
    };

    const res = await createInvestment({
      operationId,
      amount: 5000,
      acceptRiskWarning: false,
    });
    console.log("RESULT 3:", JSON.stringify(res));
    expect(res.data?.error).toBe("Risco incompatível");
    expect(res.data?.requiresRiskWarning).toBe(true);
  });

  it("deve permitir investimento e registrar arrependimento/desistência CVM 88 dentro de D+5", async () => {
    mockSession = {
      id: investorId,
      email: "investor-cvm@example.com",
      name: "Investidor Teste",
      role: "INVESTOR",
      approved: true,
    };

    const res = await createInvestment({
      operationId,
      amount: 5000,
      acceptRiskWarning: true,
    });
    console.log("RESULT 4 (create):", JSON.stringify(res));
    const invId = res.data?.data?.investmentId;
    expect(invId).toBeDefined();

    mockSession = {
      id: "admin",
      email: "admin@example.com",
      name: "Admin",
      role: "ADMIN",
      approved: true,
    };
    const confirmRes = await confirmInvestment({ investmentId: invId! });
    console.log("RESULT 4 (confirm):", JSON.stringify(confirmRes));

    mockSession = {
      id: investorId,
      email: "investor-cvm@example.com",
      name: "Investidor Teste",
      role: "INVESTOR",
      approved: true,
    };

    const cancelRes = await requestInvestmentCancellation({ investmentId: invId! });
    console.log("RESULT 4 (cancel):", JSON.stringify(cancelRes));
    expect(cancelRes.data?.error).toBeUndefined();
    expect(cancelRes.data?.success).toBe(true);

    const checkInv = await prisma.investment.findUnique({ where: { id: invId } });
    expect(checkInv?.status).toBe("CANCELLED");
  });

  it("deve rejeitar desistência CVM se prazo de D+5 dias úteis estiver expirado", async () => {
    mockSession = {
      id: investorId,
      email: "investor-cvm@example.com",
      name: "Investidor Teste",
      role: "INVESTOR",
      approved: true,
    };

    const res = await createInvestment({
      operationId,
      amount: 5000,
      acceptRiskWarning: true,
    });
    console.log("RESULT 5 (create):", JSON.stringify(res));
    const invId = res.data?.data?.investmentId;
    expect(invId).toBeDefined();

    mockSession = {
      id: "admin",
      email: "admin@example.com",
      name: "Admin",
      role: "ADMIN",
      approved: true,
    };
    await confirmInvestment({ investmentId: invId! });

    await prisma.investment.update({
      where: { id: invId },
      data: { withdrawalDeadline: new Date(Date.now() - 60000) },
    });

    mockSession = {
      id: investorId,
      email: "investor-cvm@example.com",
      name: "Investidor Teste",
      role: "INVESTOR",
      approved: true,
    };

    const cancelRes = await requestInvestmentCancellation({ investmentId: invId! });
    console.log("RESULT 5 (cancel):", JSON.stringify(cancelRes));
    expect(cancelRes.data?.error).toContain("prazo de desistência");
  });
});

describe("Testes de Integração - Ciclos Financeiros (Fase 7.1)", () => {
  let operationId: string;

  beforeEach(async () => {
    const project = await prisma.fundingProject.create({
      data: { name: "Projeto Ciclos", productCategory: "Eletrônicos", profitSplitPct: 0.5 },
    });
    const operation = await prisma.fundingOperation.create({
      data: { operationCode: "OP-CYCLE-01", projectId: project.id, totalAmount: 50000 },
    });
    operationId = operation.id;

    const existingConfig = await prisma.systemConfig.findFirst();
    if (!existingConfig) {
      await prisma.systemConfig.create({ data: { salesTaxRate: 0.1, opExRate: 0.05 } });
    }

    mockSession = { id: "admin", email: "admin@example.com", name: "Admin", role: "ADMIN", approved: true };
  });

  afterEach(async () => {
    await prisma.cycleSale.deleteMany();
    await prisma.operationCycle.deleteMany();
    await prisma.importLot.deleteMany();
    await prisma.fundingOperation.deleteMany();
    await prisma.fundingProject.deleteMany();
  });

  it("recomputeCycle aplica piso zero: prejuízo não gera investorShare/companyShare negativos", async () => {
    const lot = await prisma.importLot.create({
      data: { batchCode: "LOTE-PREJUIZO", operationId, totalCostNationalized: 10000, quantityItems: 100 },
    });

    // Vende tudo por menos do que custou (prejuízo real na operação)
    const saleRes = await registerCycleSale({
      operationId,
      lotId: lot.id,
      buyerName: "Comprador Teste",
      quantity: 100,
      unitPrice: 50,
      saleDate: new Date().toISOString(),
    });
    expect(saleRes.data?.error).toBeUndefined();

    const cycle = await prisma.operationCycle.findFirst({ where: { operationId } });
    expect(cycle).not.toBeNull();
    expect(cycle!.grossRevenue).toBe(5000);
    expect(cycle!.totalCost).toBe(10000);
    // netProfit = 5000 - impostos/opex - 10000 -> claramente negativo
    expect(cycle!.investorShare).toBe(0);
    expect(cycle!.companyShare).toBe(0);
  });

  it("closeCycle distribui investorShare proporcionalmente entre os investimentos confirmados", async () => {
    const investorA = await prisma.user.create({
      data: { email: "dist-a@example.com", password: "x", name: "Investidor A", role: "INVESTOR", approved: true },
    });
    const investorB = await prisma.user.create({
      data: { email: "dist-b@example.com", password: "x", name: "Investidor B", role: "INVESTOR", approved: true },
    });
    const invA = await prisma.investment.create({
      data: { userId: investorA.id, operationId, amount: 30000, status: "CONFIRMED" },
    });
    const invB = await prisma.investment.create({
      data: { userId: investorB.id, operationId, amount: 20000, status: "CONFIRMED" },
    });

    const lot = await prisma.importLot.create({
      data: { batchCode: "LOTE-DIST", operationId, totalCostNationalized: 20000, quantityItems: 100 },
    });
    const saleRes = await registerCycleSale({
      operationId,
      lotId: lot.id,
      buyerName: "Comprador Teste",
      quantity: 100,
      unitPrice: 500, // grossRevenue = 50000
      saleDate: new Date().toISOString(),
    });
    const cycleId = saleRes.data?.data?.cycleId as string;

    const cycleBefore = await prisma.operationCycle.findUniqueOrThrow({ where: { id: cycleId } });
    // netProfit = 50000 - 10% - 5% - 20000 = 22500; investorShare (50%) = 11250
    expect(cycleBefore.investorShare).toBeCloseTo(11250);

    await closeCycle({ cycleId });

    const updatedA = await prisma.investment.findUniqueOrThrow({ where: { id: invA.id } });
    const updatedB = await prisma.investment.findUniqueOrThrow({ where: { id: invB.id } });

    // Split proporcional: A tem 60% do capital (30k/50k), B tem 40% (20k/50k)
    expect(updatedA.grossReturn).toBeCloseTo(11250 * 0.6);
    expect(updatedB.grossReturn).toBeCloseTo(11250 * 0.4);
    // Investimento recem-criado (0 dias) cai na faixa de IR de 22,5%
    expect(updatedA.irAmount).toBeCloseTo(updatedA.grossReturn! * 0.225);
    expect(updatedA.netReturn).toBeCloseTo(updatedA.grossReturn! - updatedA.irAmount!);

    await prisma.investment.deleteMany({ where: { id: { in: [invA.id, invB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [investorA.id, investorB.id] } } });
  });

  it("closeCycle com autoReinvest: rendimento líquido vira novo Investment em vez de netReturn (Fase 2.1)", async () => {
    const investor = await prisma.user.create({
      data: { email: "reinvest@example.com", password: "x", name: "Investidor Reinvest", role: "INVESTOR", approved: true },
    });
    const inv = await prisma.investment.create({
      data: { userId: investor.id, operationId, amount: 10000, status: "CONFIRMED", autoReinvest: true },
    });

    const lot = await prisma.importLot.create({
      data: { batchCode: "LOTE-REINVEST", operationId, totalCostNationalized: 4000, quantityItems: 20 },
    });
    const saleRes = await registerCycleSale({
      operationId,
      lotId: lot.id,
      buyerName: "Comprador Teste",
      quantity: 20,
      unitPrice: 500, // grossRevenue = 10000
      saleDate: new Date().toISOString(),
    });
    const cycleId = saleRes.data?.data?.cycleId as string;
    await closeCycle({ cycleId });

    const original = await prisma.investment.findUniqueOrThrow({ where: { id: inv.id } });
    expect(original.grossReturn).toBeGreaterThan(0);
    // netReturn do investimento original NAO avanca — o liquido virou reaporte, nao saldo sacavel
    expect(original.netReturn).toBe(0);

    const reinvestment = await prisma.investment.findFirstOrThrow({
      where: { userId: investor.id, operationId, id: { not: inv.id } },
    });
    expect(reinvestment.status).toBe("CONFIRMED");
    expect(reinvestment.autoReinvest).toBe(true);
    expect(reinvestment.amount).toBeCloseTo(original.grossReturn! - original.irAmount!);

    await prisma.investment.deleteMany({ where: { userId: investor.id } });
    await prisma.user.delete({ where: { id: investor.id } });
  });

  it("closeCycle com autoRedeem: rendimento líquido gera WithdrawalRequest PENDING automaticamente (Fase 2.1)", async () => {
    const investor = await prisma.user.create({
      data: { email: "autoredeem@example.com", password: "x", name: "Investidor AutoRedeem", role: "INVESTOR", approved: true, pixKey: "investor@pix.com" },
    });
    const inv = await prisma.investment.create({
      data: { userId: investor.id, operationId, amount: 10000, status: "CONFIRMED", autoRedeem: true },
    });

    const lot = await prisma.importLot.create({
      data: { batchCode: "LOTE-AUTOREDEEM", operationId, totalCostNationalized: 4000, quantityItems: 20 },
    });
    const saleRes = await registerCycleSale({
      operationId,
      lotId: lot.id,
      buyerName: "Comprador Teste",
      quantity: 20,
      unitPrice: 500,
      saleDate: new Date().toISOString(),
    });
    const cycleId = saleRes.data?.data?.cycleId as string;
    await closeCycle({ cycleId });

    const updated = await prisma.investment.findUniqueOrThrow({ where: { id: inv.id } });
    expect(updated.netReturn).toBeGreaterThan(0);

    const withdrawal = await prisma.withdrawalRequest.findFirstOrThrow({ where: { userId: investor.id } });
    expect(withdrawal.status).toBe("PENDING");
    expect(withdrawal.pixKey).toBe("investor@pix.com");
    expect(withdrawal.amount).toBeCloseTo(updated.netReturn!);

    await prisma.withdrawalRequest.deleteMany({ where: { userId: investor.id } });
    await prisma.investment.deleteMany({ where: { userId: investor.id } });
    await prisma.user.delete({ where: { id: investor.id } });
  });

  it("updateLotStatus só notifica investidores com notifyTransit ativo (Fase 2.1)", async () => {
    const notifyOn = await prisma.user.create({
      data: { email: "notify-on@example.com", password: "x", name: "Quer Notificação", role: "INVESTOR", approved: true },
    });
    const notifyOff = await prisma.user.create({
      data: { email: "notify-off@example.com", password: "x", name: "Não Quer Notificação", role: "INVESTOR", approved: true },
    });
    const invOn = await prisma.investment.create({
      data: { userId: notifyOn.id, operationId, amount: 1000, status: "CONFIRMED", notifyTransit: true },
    });
    const invOff = await prisma.investment.create({
      data: { userId: notifyOff.id, operationId, amount: 1000, status: "CONFIRMED", notifyTransit: false },
    });
    const lot = await prisma.importLot.create({
      data: { batchCode: "LOTE-NOTIFY", operationId, totalCostNationalized: 1000, quantityItems: 10, status: "PEDIDO_FEITO" },
    });

    mockSession = { id: "admin", email: "admin@example.com", name: "Admin", role: "ADMIN", approved: true };
    const res = await updateLotStatus({ id: lot.id, newStatus: "TRANSITO" });
    expect(res.data?.error).toBeUndefined();

    const notifOn = await prisma.notification.findFirst({ where: { userId: notifyOn.id } });
    const notifOff = await prisma.notification.findFirst({ where: { userId: notifyOff.id } });
    expect(notifOn).not.toBeNull();
    expect(notifOff).toBeNull();

    await prisma.notification.deleteMany({ where: { userId: { in: [notifyOn.id, notifyOff.id] } } });
    await prisma.investment.deleteMany({ where: { id: { in: [invOn.id, invOff.id] } } });
    await prisma.importLot.delete({ where: { id: lot.id } });
    await prisma.user.deleteMany({ where: { id: { in: [notifyOn.id, notifyOff.id] } } });
  });

  it("closeCycle é irreversível: não permite fechar de novo nem remover venda de ciclo já fechado", async () => {
    const lot = await prisma.importLot.create({
      data: { batchCode: "LOTE-FECHADO", operationId, totalCostNationalized: 5000, quantityItems: 50 },
    });

    const saleRes = await registerCycleSale({
      operationId,
      lotId: lot.id,
      buyerName: "Comprador Teste",
      quantity: 50,
      unitPrice: 200,
      saleDate: new Date().toISOString(),
    });
    const cycleId = saleRes.data?.data?.cycleId as string;
    const saleId = (await prisma.cycleSale.findFirstOrThrow({ where: { cycleId } })).id;
    expect(cycleId).toBeDefined();

    const closeRes = await closeCycle({ cycleId });
    expect(closeRes.data?.error).toBeUndefined();

    const closedAgainRes = await closeCycle({ cycleId });
    expect(closedAgainRes.data?.error).toBe("Ciclo ja esta fechado.");

    const deleteRes = await deleteCycleSale({ saleId });
    expect(deleteRes.data?.error).toBe("Nao e possivel remover venda de um ciclo ja fechado.");
  });
});

describe("Testes de Integração - Saldo de Saque (Fase 7.1)", () => {
  let investorId: string;

  beforeEach(async () => {
    const investor = await prisma.user.create({
      data: {
        email: "investor-saque@example.com",
        name: "Investidor Saque",
        password: "hashed",
        role: "INVESTOR",
        approved: true,
      },
    });
    investorId = investor.id;
    mockSession = { id: investorId, email: investor.email, name: investor.name, role: "INVESTOR", approved: true };
  });

  afterEach(async () => {
    await prisma.withdrawalRequest.deleteMany();
    await prisma.investment.deleteMany();
    await prisma.fundingOperation.deleteMany();
    await prisma.fundingProject.deleteMany();
    await prisma.user.deleteMany();
  });

  it("bloqueia saque sem chave PIX cadastrada", async () => {
    const res = await createWithdrawalRequest({ amount: 100 });
    expect(res.data?.error).toBe("Cadastre uma chave PIX antes de solicitar saque.");
  });

  it("calcula saldo disponível como retornos confirmados menos já sacado/pendente", async () => {
    await prisma.user.update({ where: { id: investorId }, data: { pixKey: "investor@pix.com" } });

    const project = await prisma.fundingProject.create({ data: { name: "Projeto Saque", productCategory: "Geral" } });
    const operation = await prisma.fundingOperation.create({
      data: { operationCode: "OP-SAQUE-01", projectId: project.id, totalAmount: 10000 },
    });
    await prisma.investment.create({
      data: { userId: investorId, operationId: operation.id, amount: 1000, status: "SETTLED", netReturn: 1000 },
    });

    // Saldo disponível = 1000. Pedir 1000 deve passar.
    const okRes = await createWithdrawalRequest({ amount: 1000 });
    expect(okRes.data?.error).toBeUndefined();
    expect(okRes.data?.success).toBe(true);

    // Já não há mais saldo (1000 pendente consumiu tudo) — novo pedido deve falhar.
    const blockedRes = await createWithdrawalRequest({ amount: 1 });
    expect(blockedRes.data?.error).toContain("Saldo insuficiente");
  });
});

describe("Testes de Integração - Saque/Repasse do Tomador (Fase 1.2)", () => {
  let ownerId: string;

  beforeEach(async () => {
    const owner = await prisma.user.create({
      data: {
        email: "owner-saque@example.com",
        name: "Tomador Saque",
        password: "hashed",
        role: "PROJECT_OWNER",
        approved: true,
      },
    });
    ownerId = owner.id;
    mockSession = { id: ownerId, email: owner.email, name: owner.name, role: "PROJECT_OWNER", approved: true };
  });

  afterEach(async () => {
    await prisma.withdrawalRequest.deleteMany();
    await prisma.cycleSale.deleteMany();
    await prisma.operationCycle.deleteMany();
    await prisma.fundingOperation.deleteMany();
    await prisma.fundingProject.deleteMany();
    await prisma.user.deleteMany();
  });

  it("bloqueia repasse sem chave PIX cadastrada", async () => {
    const res = await createOwnerWithdrawalRequest({ amount: 100 });
    expect(res.data?.error).toBe("Cadastre uma chave PIX antes de solicitar repasse.");
  });

  it("calcula saldo disponível a partir do companyShare de ciclos fechados do próprio projeto", async () => {
    await prisma.user.update({ where: { id: ownerId }, data: { pixKey: "owner@pix.com" } });

    const project = await prisma.fundingProject.create({
      data: { name: "Projeto Tomador", productCategory: "Geral", ownerId, profitSplitPct: 0.5 },
    });
    const operation = await prisma.fundingOperation.create({
      data: { operationCode: "OP-OWNER-SAQUE-01", projectId: project.id, totalAmount: 10000 },
    });
    await prisma.operationCycle.create({
      data: { operationId: operation.id, cycleNumber: 1, status: "COMPLETED", companyShare: 500 },
    });

    const okRes = await createOwnerWithdrawalRequest({ amount: 500 });
    expect(okRes.data?.error).toBeUndefined();
    expect(okRes.data?.success).toBe(true);

    const blockedRes = await createOwnerWithdrawalRequest({ amount: 1 });
    expect(blockedRes.data?.error).toContain("Saldo insuficiente");
  });
});

describe("Testes de Integração - Aceite de Simulação (Fase 7.1)", () => {
  let investorId: string;
  let ownerId: string;
  let simulationId: string;

  beforeEach(async () => {
    const investor = await prisma.user.create({
      data: { email: "sim-investor@example.com", name: "Investidor Sim", password: "hashed", role: "INVESTOR" },
    });
    const owner = await prisma.user.create({
      data: { email: "sim-owner@example.com", name: "Tomador Sim", password: "hashed", role: "PROJECT_OWNER" },
    });
    investorId = investor.id;
    ownerId = owner.id;

    const simulation = await prisma.simulation.create({
      data: {
        name: "Simulação Teste Aceite",
        inputsJson: JSON.stringify({ initialCapital: 20000, investorCapital: 15000 }),
        resultsJson: JSON.stringify([]),
        investorId,
        investorStatus: "ENVIADA",
        ownerId,
        ownerStatus: "ENVIADA",
        status: "ENVIADA",
      },
    });
    simulationId = simulation.id;
  });

  afterEach(async () => {
    await prisma.projectTimelineEvent.deleteMany();
    await prisma.investment.deleteMany();
    await prisma.simulation.deleteMany();
    await prisma.fundingOperation.deleteMany();
    await prisma.fundingProject.deleteMany();
    await prisma.user.deleteMany();
  });

  it("só cria o projeto quando os dois lados aceitam, e cria projeto+operação+investment em transação", async () => {
    // Lado do investidor aceita primeiro — ainda falta o tomador.
    mockSession = { id: investorId, email: "sim-investor@example.com", name: "Investidor Sim", role: "INVESTOR", approved: true };
    const firstRes = await updateSimulationStatus({ id: simulationId, status: "ACEITA" });
    expect(firstRes.data?.data?.status).toBe("ENVIADA");
    expect(firstRes.data?.data?.waitingForOtherSide).toBe(true);

    const noProjectYet = await prisma.fundingProject.findFirst();
    expect(noProjectYet).toBeNull();

    // Lado do tomador aceita — agora os dois lados aceitaram, deve converter em projeto.
    mockSession = { id: ownerId, email: "sim-owner@example.com", name: "Tomador Sim", role: "PROJECT_OWNER", approved: true };
    const secondRes = await updateSimulationStatus({ id: simulationId, status: "ACEITA" });
    expect(secondRes.data?.error).toBeUndefined();

    const project = await prisma.fundingProject.findFirst({ where: { ownerId } });
    expect(project).not.toBeNull();
    expect(project!.ownerApproved).toBe(false);

    const operation = await prisma.fundingOperation.findFirst({ where: { projectId: project!.id } });
    expect(operation).not.toBeNull();
    // Meta de captação = aporte dos investidores (capital próprio do tomador não é captado)
    expect(operation!.totalAmount).toBe(15000);
    expect(operation!.fundedAmount).toBe(15000);

    const investment = await prisma.investment.findFirst({ where: { operationId: operation!.id } });
    expect(investment).not.toBeNull();
    expect(investment!.userId).toBe(investorId);
    expect(investment!.amount).toBe(15000);
    expect(investment!.status).toBe("PENDING");

    const timelineEvent = await prisma.projectTimelineEvent.findFirst({ where: { projectId: project!.id } });
    expect(timelineEvent).not.toBeNull();
    expect(timelineEvent!.type).toBe("SIMULATION_ACCEPTED");

    const finalSimulation = await prisma.simulation.findUnique({ where: { id: simulationId } });
    expect(finalSimulation!.status).toBe("ACEITA");
  });

  it("getSimulationProposalPdf gera o PDF para os lados envolvidos e bloqueia terceiros (Fase 1.4)", async () => {
    // Renderização real de PDF (@react-pdf/renderer) é CPU-bound e pode passar do
    // timeout padrão de 5s em máquinas sob carga — timeout maior só para este teste.
    mockSession = { id: investorId, email: "sim-investor@example.com", name: "Investidor Sim", role: "INVESTOR", approved: true };
    const investorRes = await getSimulationProposalPdf(simulationId);
    expect(investorRes).not.toHaveProperty("error");
    expect(typeof (investorRes as any).data).toBe("string");
    expect((investorRes as any).data.length).toBeGreaterThan(0);

    mockSession = { id: ownerId, email: "sim-owner@example.com", name: "Tomador Sim", role: "PROJECT_OWNER", approved: true };
    const ownerRes = await getSimulationProposalPdf(simulationId);
    expect(ownerRes).not.toHaveProperty("error");

    const outsider = await prisma.user.create({
      data: { email: "sim-outsider@example.com", name: "Investidor Estranho", password: "hashed", role: "INVESTOR" },
    });
    mockSession = { id: outsider.id, email: outsider.email, name: outsider.name, role: "INVESTOR", approved: true };
    const outsiderRes = await getSimulationProposalPdf(simulationId);
    expect((outsiderRes as any).error).toBe("Sem permissão.");
  }, 15000);
});

describe("Testes de Integração - Paginação de Transações Recentes (Fase 2.7)", () => {
  let operationId: string;
  let cycleId: string;

  beforeEach(async () => {
    const investor = await prisma.user.create({
      data: { email: "trans-investor@example.com", password: "x", name: "Investidor Transações", role: "INVESTOR", approved: true },
    });
    const project = await prisma.fundingProject.create({
      data: { name: "Projeto Transações", productCategory: "Geral" },
    });
    const operation = await prisma.fundingOperation.create({
      data: { operationCode: "OP-TRANS-01", projectId: project.id, totalAmount: 100000 },
    });
    operationId = operation.id;
    const cycle = await prisma.operationCycle.create({
      data: { operationId, cycleNumber: 1 },
    });
    cycleId = cycle.id;

    // 3 investimentos em dias ímpares (1, 3, 5) e 3 vendas em dias pares (2, 4, 6) —
    // intercalados propositalmente para expor o bug de paginar cada tabela à parte.
    const day = (n: number) => new Date(2026, 0, n);
    for (const d of [1, 3, 5]) {
      const inv = await prisma.investment.create({
        data: { userId: investor.id, operationId, amount: 100, status: "CONFIRMED" },
      });
      await prisma.investment.update({ where: { id: inv.id }, data: { createdAt: day(d) } });
    }
    for (const d of [2, 4, 6]) {
      await prisma.cycleSale.create({
        data: { cycleId, buyerName: `Comprador Dia ${d}`, quantity: 1, unitPrice: 100, totalValue: 100, saleDate: day(d) },
      });
    }

    mockSession = { id: "admin", email: "admin@example.com", name: "Admin", role: "ADMIN", approved: true };
  });

  afterEach(async () => {
    await prisma.cycleSale.deleteMany();
    await prisma.operationCycle.deleteMany();
    await prisma.investment.deleteMany();
    await prisma.fundingOperation.deleteMany();
    await prisma.fundingProject.deleteMany();
    await prisma.user.deleteMany({ where: { email: "trans-investor@example.com" } });
  });

  it("página 2 reflete a ordenação cronológica combinada real, não o skip isolado de cada tabela", async () => {
    // Ordem global desc por data: dia6(venda), dia5(aporte), dia4(venda), dia3(aporte), dia2(venda), dia1(aporte)
    const page2 = await getRecentTransactions(2, 2);
    expect(page2.total).toBe(6);
    expect(page2.data).toHaveLength(2);
    // Item correto da página 2: dia4 (venda) e dia3 (aporte) — a versão com bug
    // retornava dia2/dia1 (esgotava os aportes ao pular 2 de cada tabela isoladamente).
    expect(page2.data![0].description).toContain("Dia 4");
    expect(page2.data![1].value).toBe(100);
    expect(new Date(page2.data![0].date).getDate()).toBe(4);
    expect(new Date(page2.data![1].date).getDate()).toBe(3);
  });
});

describe("Testes de Integração - Radar de Mercado / Mercado Livre (Fase 5)", () => {
  let ownerId: string;
  let projectId: string;
  let mappingId: string;

  beforeEach(async () => {
    mockSession = { id: "admin", email: "admin@example.com", name: "Admin", role: "ADMIN", approved: true };

    const owner = await prisma.user.create({
      data: { email: "mercado-owner@example.com", password: "x", name: "Tomador Mercado", role: "PROJECT_OWNER", approved: true },
    });
    ownerId = owner.id;

    const project = await prisma.fundingProject.create({
      data: { name: "Projeto Mercado", productCategory: "Eletrônicos", status: "ACTIVE", ownerId },
    });
    projectId = project.id;

    const mappingRes = await upsertCategoryMapping({ internalCategory: "Eletrônicos", mlSiteId: "MLB", mlCategoryId: "MLB1430" });
    if (!mappingRes.data?.data) throw new Error(`upsertCategoryMapping falhou no setup: ${JSON.stringify(mappingRes)}`);
    mappingId = mappingRes.data.data.id;

    // Dois snapshots (semanas diferentes) para exercitar o histórico
    await prisma.marketTrendSnapshot.create({
      data: {
        mlSiteId: "MLB",
        mlCategoryId: "MLB1430",
        payloadJson: JSON.stringify([
          { keyword: "fone bluetooth", url: "x", products: [{ id: "MLB1", title: "Fone X", price: 99.9, currencyId: "BRL", thumbnail: "https://x/img1.jpg", permalink: "https://x/1" }] },
        ]),
        fetchedAt: new Date(2026, 0, 1),
      },
    });
    await prisma.marketTrendSnapshot.create({
      data: {
        mlSiteId: "MLB",
        mlCategoryId: "MLB1430",
        payloadJson: JSON.stringify([
          { keyword: "carregador usb-c", url: "x", products: [{ id: "MLB2", title: "Carregador Y", price: 49.9, currencyId: "BRL", thumbnail: "https://x/img2.jpg", permalink: "https://x/2" }] },
        ]),
        fetchedAt: new Date(2026, 0, 8),
      },
    });
  });

  afterEach(async () => {
    await prisma.marketTrendSnapshot.deleteMany();
    await prisma.productCategoryMapping.deleteMany();
    await prisma.fundingProject.deleteMany();
    await prisma.user.deleteMany({ where: { email: "mercado-owner@example.com" } });
  });

  it("upsertCategoryMapping bloqueia categoria interna duplicada e deleteCategoryMapping remove", async () => {
    const dup = await upsertCategoryMapping({ internalCategory: "Eletrônicos", mlSiteId: "MLB", mlCategoryId: "MLB9999" });
    expect(dup.data?.error).toContain("já está mapeada");

    const delRes = await deleteCategoryMapping({ id: mappingId });
    expect(delRes.data?.success).toBe(true);
    const remaining = await prisma.productCategoryMapping.findUnique({ where: { id: mappingId } });
    expect(remaining).toBeNull();
  });

  it("getMarketTrendsForInvestor usa o snapshot mais recente e marca categoria ativa da APTRADE", async () => {
    mockSession = { id: "any-investor", email: "investor@example.com", name: "Investidor", role: "INVESTOR", approved: true };
    const res = await getMarketTrendsForInvestor();
    expect(res.data).toHaveLength(1);
    const trend = res.data![0];
    expect(trend.internalCategory).toBe("Eletrônicos");
    expect(trend.isActiveCategory).toBe(true);
    // Snapshot mais recente (08/01), nao o mais antigo (01/01)
    expect(trend.trends.map((t) => t.keyword)).toEqual(["carregador usb-c"]);
    expect(trend.trends[0].products).toEqual([
      { id: "MLB2", title: "Carregador Y", price: 49.9, currencyId: "BRL", thumbnail: "https://x/img2.jpg", permalink: "https://x/2" },
    ]);
  });

  it("getMarketTrendsForOwner só devolve dados do próprio projeto e bloqueia terceiros", async () => {
    mockSession = { id: ownerId, email: "mercado-owner@example.com", name: "Tomador Mercado", role: "PROJECT_OWNER", approved: true };
    const res = await getMarketTrendsForOwner(projectId);
    expect(res.data?.internalCategory).toBe("Eletrônicos");
    expect(res.data?.trends.map((t) => t.keyword)).toEqual(["carregador usb-c"]);

    const outsider = await prisma.user.create({
      data: { email: "mercado-outsider@example.com", password: "x", name: "Outro Tomador", role: "PROJECT_OWNER" },
    });
    mockSession = { id: outsider.id, email: outsider.email, name: outsider.name, role: "PROJECT_OWNER", approved: true };
    const outsiderRes = await getMarketTrendsForOwner(projectId);
    expect(outsiderRes.error).toContain("não autorizado");

    await prisma.user.delete({ where: { id: outsider.id } });
  });

  it("getCategoryTrendHistory devolve os snapshots do mais recente para o mais antigo", async () => {
    mockSession = { id: "any-investor", email: "investor@example.com", name: "Investidor", role: "INVESTOR", approved: true };
    const res = await getCategoryTrendHistory("MLB1430");
    expect(res.data).toHaveLength(2);
    expect(res.data![0].trends.map((t) => t.keyword)).toEqual(["carregador usb-c"]);
    expect(res.data![1].trends.map((t) => t.keyword)).toEqual(["fone bluetooth"]);
  });
});


// Roda uma única vez, depois de todos os blocos: desconecta e apaga o banco de teste.
afterAll(async () => {
  await prisma.$disconnect();
  for (const p of [dbPath, `${dbPath}-journal`]) {
    if (existsSync(p)) {
      try {
        unlinkSync(p);
      } catch (e) {}
    }
  }
});
