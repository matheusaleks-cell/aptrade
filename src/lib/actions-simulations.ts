"use server";

import { prisma } from "./prisma";
import { getSession } from "./auth";
import { revalidatePath } from "next/cache";
import type { SimulatorInputs, BatchProjection } from "./calculations";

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

export async function saveSimulation(data: {
  name: string;
  leadId?: string;
  userId?: string;
  inputs: SimulatorInputs;
  results: BatchProjection[];
  description?: string;
  riskNotes?: string;
  expectedMonths?: number;
  minInvestment?: number;
}) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  if (!data.name) return { error: "Nome da simulacao e obrigatorio." };

  const simulation = await prisma.simulation.create({
    data: {
      name: data.name,
      leadId: data.leadId || null,
      userId: data.userId || null,
      inputsJson: JSON.stringify(data.inputs),
      resultsJson: JSON.stringify(data.results),
      description: data.description || null,
      riskNotes: data.riskNotes || null,
      expectedMonths: data.expectedMonths || null,
      minInvestment: data.minInvestment || null,
      status: "ENVIADA",
    },
  });

  revalidatePath("/admin/simulador");
  return { success: true, data: { id: simulation.id } };
}

export async function getSimulations() {
  const session = await getSession();
  if (!session) return { error: "Nao autorizado." };

  const where: any = {};
  // Se não for admin, o usuário só vê as simulações vinculadas ao seu ID
  if (session.role !== "ADMIN") {
    where.userId = session.id;
  }

  const simulations = await prisma.simulation.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      lead: { select: { id: true, name: true } },
      user: { select: { id: true, name: true, role: true } },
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
      user: s.user,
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

export async function updateSimulationStatus(id: string, status: "ACEITA" | "RECUSADA") {
  const session = await getSession();
  if (!session) return { error: "Nao autorizado." };

  const simulation = await prisma.simulation.findUnique({
    where: { id },
    include: { user: true }
  });
  if (!simulation) return { error: "Simulacao nao encontrada." };

  // Se não for admin e não for a simulação do próprio usuário, nega
  if (session.role !== "ADMIN" && simulation.userId !== session.id) {
    return { error: "Nao autorizado." };
  }

  if (simulation.status !== "ENVIADA") {
    return { error: "Apenas simulacoes com status Enviada podem ser atualizadas." };
  }

  if (status === "RECUSADA") {
    await prisma.simulation.update({ where: { id }, data: { status: "RECUSADA" } });
    revalidatePath("/admin/simulador");
    revalidatePath("/investidor");
    revalidatePath("/dono-projeto");
    return { success: true };
  }

  // ACEITA: converte a simulacao num projeto ativo
  const inputs = JSON.parse(simulation.inputsJson) as SimulatorInputs;

  const project = await prisma.$transaction(async (tx) => {
    // Determina o dono do projeto se o usuário atrelado for PROJECT_OWNER
    const ownerId = simulation.user?.role === "PROJECT_OWNER" ? simulation.userId : null;

    const proj = await tx.fundingProject.create({
      data: {
        name: simulation.name,
        description: simulation.description,
        riskNotes: simulation.riskNotes,
        productCategory: "Importacao",
        status: "ACTIVE",
        ownerId,
      },
    });

    const operationCode = `OP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    await tx.fundingOperation.create({
      data: {
        operationCode,
        projectId: proj.id,
        totalAmount: inputs.initialCapital,
        minInvestment: simulation.minInvestment ?? 1000,
        expectedMonths: simulation.expectedMonths ?? 6,
        status: "DRAFT",
      },
    });

    await tx.simulation.update({
      where: { id },
      data: { status: "ACEITA", projectId: proj.id },
    });

    // Se o usuário atrelado for um INVESTOR, podemos criar o investimento inicial correspondente ao valor inicial simulado!
    if (simulation.user?.role === "INVESTOR") {
      // cria um investimento rascunho ou pendente para esse investidor
      // (caso queira que a simulação vire um investimento de verdade na hora que ele aceita!)
      // No code existing, let's keep it creating a draft operation that can receive investments.
    }

    return proj;
  });

  revalidatePath("/admin/simulador");
  revalidatePath("/admin/projetos");
  revalidatePath("/investidor");
  revalidatePath("/dono-projeto");
  return { success: true, data: { projectId: project.id } };
}
