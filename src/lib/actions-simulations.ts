"use server";

import { prisma } from "./prisma";
import { getSession } from "./auth";
import { logAudit } from "./audit";
import { revalidatePath } from "next/cache";
import type { SimulatorInputs, BatchProjection } from "./calculations";
import { z } from "zod";
import { authAction } from "./safe-action";
import { createUserWithInvite } from "./actions-invite";
import { DEFAULT_PRODUCT_CATEGORIES, mergeOptions } from "./catalogs";
import { createWithUniqueCode } from "./unique-code";

// ==================== ADMIN - SIMULATION MANAGEMENT ====================

export async function getLeadOptions() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  const leads = await prisma.lead.findMany({
    where: { isArchived: false },
    select: { id: true, name: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return { success: true, data: leads };
}

export async function getUserOptions() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  const users = await prisma.user.findMany({
    where: { role: { in: ["INVESTOR", "PROJECT_OWNER"] } },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { name: "asc" },
  });

  return { success: true, data: users };
}

interface NewPersonInput {
  name: string; // PF: nome completo; PJ: nome do responsável pelo acesso
  email: string;
  phone?: string;
  cpfCnpj?: string;
  personType?: "PF" | "PJ";
  companyName?: string;
  tradeName?: string;
  stateRegistration?: string;
  cep?: string;
  street?: string;
  addressNumber?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
}

export async function saveSimulation(data: {
  /** Quando informado, edita a simulação existente (só enquanto não foi aprovada/reprovada). */
  id?: string;
  name: string;
  leadId?: string;
  investorId?: string;
  investorNew?: NewPersonInput;
  ownerId?: string;
  ownerNew?: NewPersonInput;
  inputs: SimulatorInputs;
  results: BatchProjection[];
  description?: string;
  riskNotes?: string;
  expectedMonths?: number;
  minInvestment?: number;
  productCategory?: string;
  ncm?: string;
  originCountry?: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  if (!data.name) return { error: "Nome da simulacao e obrigatorio." };

  if (data.id) {
    const current = await prisma.simulation.findUnique({ where: { id: data.id }, select: { status: true } });
    if (!current) return { error: "Simulação não encontrada." };
    if (current.status !== "ENVIADA") {
      return { error: "Esta simulação já foi aprovada ou reprovada e não pode mais ser editada." };
    }
  }

  // Cadastro inline: cria investidor/tomador na hora (se o admin optou por "cadastrar novo"
  // em vez de selecionar alguém já existente) e já envia o link de acesso ao portal.
  // Valida a disponibilidade dos e-mails ANTES de criar qualquer conta — assim, se um dos
  // dois cadastros for invalido, nao deixamos o outro ja criado (e convidado por e-mail)
  // orfao de uma simulacao, o que tambem bloquearia uma nova tentativa por e-mail duplicado.
  if (data.investorNew) {
    const exists = await prisma.user.findUnique({ where: { email: data.investorNew.email.trim().toLowerCase() } });
    if (exists) return { error: `Investidor: Já existe um usuário cadastrado com o e-mail ${data.investorNew.email}.` };
  }
  if (data.ownerNew) {
    const exists = await prisma.user.findUnique({ where: { email: data.ownerNew.email.trim().toLowerCase() } });
    if (exists) return { error: `Tomador: Já existe um usuário cadastrado com o e-mail ${data.ownerNew.email}.` };
  }

  // Credenciais geradas para quem foi cadastrado agora (mostradas uma única vez ao admin)
  const credentials: { role: string; name: string; username: string; tempPassword: string }[] = [];

  let investorId = data.investorId || null;
  if (!investorId && data.investorNew) {
    const created = await createUserWithInvite({ role: "INVESTOR", ...data.investorNew });
    if ("error" in created) return { error: `Investidor: ${created.error}` };
    investorId = created.userId;
    credentials.push({ role: "Investidor", name: data.investorNew.name, username: created.username, tempPassword: created.tempPassword });
  }

  let ownerId = data.ownerId || null;
  if (!ownerId && data.ownerNew) {
    const created = await createUserWithInvite({ role: "PROJECT_OWNER", ...data.ownerNew });
    if ("error" in created) return { error: `Tomador: ${created.error}` };
    ownerId = created.userId;
    credentials.push({ role: "Tomador", name: data.ownerNew.companyName || data.ownerNew.name, username: created.username, tempPassword: created.tempPassword });
  }

  const simulationData = {
      name: data.name,
      leadId: data.leadId || null,
      // A categoria do produto viaja junto dos parâmetros (sem coluna nova no banco)
      inputsJson: JSON.stringify({
        ...data.inputs,
        productCategory: data.productCategory?.trim() || undefined,
        ncm: data.ncm?.trim() || undefined,
        originCountry: data.originCountry?.trim() || undefined,
      }),
      resultsJson: JSON.stringify(data.results),
      description: data.description || null,
      riskNotes: data.riskNotes || null,
      expectedMonths: data.expectedMonths || null,
      minInvestment: data.minInvestment || null,
      status: "ENVIADA",
      investorId,
      investorStatus: investorId ? "ENVIADA" : null,
      ownerId,
      ownerStatus: ownerId ? "ENVIADA" : null,
  };
  // Editar reinicia a decisão das partes: elas precisam avaliar a versão nova
  const simulation = data.id
    ? await prisma.simulation.update({ where: { id: data.id }, data: simulationData })
    : await prisma.simulation.create({ data: simulationData });

  revalidatePath("/admin/simulador");
  return { success: true, data: { id: simulation.id, credentials } };
}

export async function getSimulations() {
  const session = await getSession();
  if (!session) return { error: "Nao autorizado." };

  const where: any = {};
  // Se não for admin, o usuário só vê as simulações em que aparece como investidor ou tomador.
  if (session.role !== "ADMIN") {
    where.OR = [{ investorId: session.id }, { ownerId: session.id }];
  }

  const simulations = await prisma.simulation.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      lead: { select: { id: true, name: true } },
      investor: { select: { id: true, name: true, role: true } },
      owner: { select: { id: true, name: true, role: true, companyName: true, tradeName: true } },
      project: { select: { id: true, name: true } },
    },
  });

  return {
    success: true,
    data: simulations.map((s) => ({
      id: s.id,
      name: s.name,
      status: s.status,
      lead: s.lead,
      investor: s.investor,
      investorStatus: s.investorStatus,
      owner: s.owner,
      ownerStatus: s.ownerStatus,
      project: s.project,
      inputs: JSON.parse(s.inputsJson) as SimulatorInputs,
      results: JSON.parse(s.resultsJson) as BatchProjection[],
      description: s.description,
      riskNotes: s.riskNotes,
      expectedMonths: s.expectedMonths,
      minInvestment: s.minInvestment,
      createdAt: s.createdAt,
    })),
  };
}

export const updateSimulationStatus = authAction
  .inputSchema(
    z.object({
      id: z.string().min(1),
      status: z.enum(["ACEITA", "RECUSADA"]),
    })
  )
  .action(async ({ parsedInput: { id, status }, ctx: { session } }) => {
  const simulation = await prisma.simulation.findUnique({
    where: { id },
    include: { investor: true, owner: true },
  });
  if (!simulation) return { error: "Simulacao nao encontrada." };

  // Descobre qual lado esta decidindo: admin decide por qualquer lado ainda pendente,
  // investidor/tomador só decidem pelo próprio lado.
  const isInvestorSide = simulation.investorId === session.id;
  const isOwnerSide = simulation.ownerId === session.id;
  if (session.role !== "ADMIN" && !isInvestorSide && !isOwnerSide) {
    return { error: "Nao autorizado." };
  }

  if (simulation.status !== "ENVIADA") {
    return { error: "Apenas simulacoes com status Enviada podem ser atualizadas." };
  }

  const updateData: { investorStatus?: string; ownerStatus?: string } = {};
  if (session.role === "ADMIN") {
    // Admin decidindo em nome de ambos os lados presentes (uso administrativo/legado).
    if (simulation.investorId && simulation.investorStatus === "ENVIADA") updateData.investorStatus = status;
    if (simulation.ownerId && simulation.ownerStatus === "ENVIADA") updateData.ownerStatus = status;
  } else if (isInvestorSide) {
    if (simulation.investorStatus !== "ENVIADA") return { error: "Você já decidiu sobre esta proposta." };
    updateData.investorStatus = status;
  } else if (isOwnerSide) {
    if (simulation.ownerStatus !== "ENVIADA") return { error: "Você já decidiu sobre esta proposta." };
    updateData.ownerStatus = status;
  }

  const nextInvestorStatus = updateData.investorStatus ?? simulation.investorStatus;
  const nextOwnerStatus = updateData.ownerStatus ?? simulation.ownerStatus;
  const hasAnyRecipient = !!simulation.investorId || !!simulation.ownerId;

  let aggregateStatus: "ENVIADA" | "ACEITA" | "RECUSADA";
  if (!hasAnyRecipient) {
    // Simulacao vinculada so a um Lead (sem investidor/tomador ainda): nao ha "lado"
    // nenhum para aguardar, entao a decisao do admin e direta.
    aggregateStatus = status;
  } else {
    // Recusada se qualquer lado presente recusou; aceita só quando todos os lados
    // presentes aceitaram; enquanto isso, continua "ENVIADA" aguardando o outro lado.
    const sides = [nextInvestorStatus, nextOwnerStatus].filter((s): s is string => !!s);
    if (sides.some((s) => s === "RECUSADA")) aggregateStatus = "RECUSADA";
    else if (sides.length > 0 && sides.every((s) => s === "ACEITA")) aggregateStatus = "ACEITA";
    else aggregateStatus = "ENVIADA";
  }

  if (aggregateStatus !== "ACEITA") {
    await prisma.simulation.update({
      where: { id },
      data: { ...updateData, status: aggregateStatus },
    });
    await logAudit(
      session,
      aggregateStatus === "RECUSADA" ? "SIMULATION_REJECTED" : "SIMULATION_PARTIAL_ACCEPT",
      "Simulation",
      id,
      { name: simulation.name, investorStatus: nextInvestorStatus, ownerStatus: nextOwnerStatus }
    );
    revalidatePath("/admin/simulador");
    revalidatePath("/investidor");
    revalidatePath("/dono-projeto");
    const bothSidesPresent = !!simulation.investorId && !!simulation.ownerId;
    return {
      success: true,
      data: {
        status: aggregateStatus,
        waitingForOtherSide: aggregateStatus === "ENVIADA" && bothSidesPresent,
      },
    };
  }

  // ACEITA (todos os lados presentes aceitaram): converte a simulacao num projeto ativo.
  const inputs = JSON.parse(simulation.inputsJson) as SimulatorInputs & { productCategory?: string; ncm?: string; originCountry?: string };

  // A transacao inteira e retentada (nao so o codigo) porque o $transaction interativo
  // ja garante rollback atomico de tudo (incluindo o FundingProject) se a criacao da
  // FundingOperation colidir por P2002 — refazer do zero com um novo operationCode
  // nao deixa registro duplicado para tras.
  const project = await createWithUniqueCode(
    () => `OP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    (operationCode) => prisma.$transaction(async (tx) => {
    const proj = await tx.fundingProject.create({
      data: {
        name: simulation.name,
        description: simulation.description,
        riskNotes: simulation.riskNotes,
        // Mesma categoria usada no Radar de Mercado (mapeamento Mercado Livre)
        productCategory: inputs.productCategory || "Importacao",
        ncm: inputs.ncm || null,
        originCountry: inputs.originCountry || null,
        // Divisão definida na simulação: split do investidor e parte da Aptrade
        profitSplitPct: inputs.investorSplitPct ?? 0.5,
        aptradeSharePct: inputs.aptradeSharePct ?? 0,
        status: "ACTIVE",
        ownerId: simulation.ownerId,
        // Mesmo que o tomador ja tenha sido aprovado em outro projeto, este
        // projeto especifico exige uma nova revisao de cadastro/documentos.
        ownerApproved: false,
      },
    });

    const investorAmount = inputs.investorCapital ?? inputs.initialCapital;

    const operation = await tx.fundingOperation.create({
      data: {
        operationCode,
        projectId: proj.id,
        // Meta de captação = o que vem de investidores (o capital próprio do tomador não é captado)
        totalAmount: (inputs.investorCapital ?? 0) > 0 ? inputs.investorCapital! : inputs.initialCapital,
        fundedAmount: simulation.investorId ? investorAmount : 0,
        minInvestment: simulation.minInvestment ?? 1000,
        expectedMonths: simulation.expectedMonths ?? 6,
        status: "DRAFT",
      },
    });

    await tx.simulation.update({
      where: { id },
      data: { ...updateData, status: "ACEITA", projectId: proj.id },
    });

    // O produto simulado já entra no estoque do projeto (1º lote), para o tomador
    // registrar as vendas sem cadastro extra. Custo = nacionalizado por unidade.
    const firstBatch = (JSON.parse(simulation.resultsJson) as BatchProjection[])[0];
    if (firstBatch && firstBatch.maxUnits > 0) {
      await tx.projectProduct.create({
        data: {
          projectId: proj.id,
          name: simulation.name,
          quantityImported: firstBatch.maxUnits,
          unitCost: firstBatch.unitCostBRL,
          suggestedPrice: inputs.salePricePerUnit,
        },
      });
    }

    // Se houver um investidor atrelado, o aporte que ele simulou vira um aporte de
    // verdade, pendente de confirmacao do admin (mesmo fluxo dos aportes manuais).
    if (simulation.investorId && investorAmount > 0) {
      await tx.investment.create({
        data: {
          userId: simulation.investorId,
          operationId: operation.id,
          amount: investorAmount,
          status: "PENDING",
        },
      });
    }

    await tx.projectTimelineEvent.create({
      data: {
        projectId: proj.id,
        type: "SIMULATION_ACCEPTED",
        title: "Proposta aceita — projeto iniciado",
        message: `A simulação "${simulation.name}" foi aceita por ${[
          simulation.investorId ? "investidor" : null,
          simulation.ownerId ? "tomador" : null,
        ]
          .filter(Boolean)
          .join(" e ")}. O projeto ${proj.name} foi criado e a operação ${operationCode} está em preparação.`,
      },
    });

    return proj;
    })
  );

  await logAudit(session, "SIMULATION_ACCEPTED", "Simulation", id, {
    name: simulation.name,
    projectId: project.id,
  });

  revalidatePath("/admin/simulador");
  revalidatePath("/admin/projetos");
  revalidatePath("/admin/aportes");
  revalidatePath("/investidor");
  revalidatePath("/investidor/portfolio");
  revalidatePath("/dono-projeto");
  return { success: true, data: { status: "ACEITA", projectId: project.id } };
  });


// Categorias sugeridas no simulador: as mapeadas no Radar de Mercado + as já usadas em projetos
export async function getProductCategoryOptions() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };
  const [mappings, projects] = await Promise.all([
    prisma.productCategoryMapping.findMany({ select: { internalCategory: true } }),
    prisma.fundingProject.findMany({ select: { productCategory: true }, distinct: ["productCategory"] }),
  ]);
  const all = new Set<string>([
    ...mappings.map((m) => m.internalCategory),
    ...projects.map((p) => p.productCategory).filter((c) => c && !/^[\d.\s]+$/.test(c) && c !== "Importacao"),
  ]);
  return { success: true, data: mergeOptions(DEFAULT_PRODUCT_CATEGORIES, [...all]) };
}
