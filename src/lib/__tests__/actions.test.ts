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
} from "../actions";
import { registerCycleSale, deleteCycleSale, closeCycle } from "../actions-cycles";
import { updateSimulationStatus } from "../actions-simulations";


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

  afterAll(async () => {
    // Desconecta o Prisma
    await prisma.$disconnect();
    // Apaga o banco de teste temporário
    if (existsSync(dbPath)) {
      try {
        unlinkSync(dbPath);
        const journalPath = `${dbPath}-journal`;
        if (existsSync(journalPath)) {
          unlinkSync(journalPath);
        }
      } catch (e) {}
    }
  });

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
    expect(operation!.totalAmount).toBe(20000);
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
});

