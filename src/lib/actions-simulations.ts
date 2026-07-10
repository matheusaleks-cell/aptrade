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
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  const simulations = await prisma.simulation.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      lead: { select: { id: true, name: true } },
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

export async function updateSimulationStatus(id: string, status: "ACEITA" | "RECUSADA") {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  const simulation = await prisma.simulation.findUnique({ where: { id } });
  if (!simulation) return { error: "Simulacao nao encontrada." };
  if (simulation.status !== "ENVIADA") {
    return { error: "Apenas simulacoes com status Enviada podem ser atualizadas." };
  }

  if (status === "RECUSADA") {
    await prisma.simulation.update({ where: { id }, data: { status: "RECUSADA" } });
    revalidatePath("/admin/simulador");
    return { success: true };
  }

  // ACEITA: converte a simulacao num projeto ativo
  const inputs = JSON.parse(simulation.inputsJson) as SimulatorInputs;

  const project = await prisma.$transaction(async (tx) => {
    const proj = await tx.fundingProject.create({
      data: {
        name: simulation.name,
        description: simulation.description,
        riskNotes: simulation.riskNotes,
        productCategory: "Importacao",
        status: "ACTIVE",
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

    return proj;
  });

  revalidatePath("/admin/simulador");
  revalidatePath("/admin/projetos");
  return { success: true, data: { projectId: project.id } };
}
