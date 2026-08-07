"use server";

// Server actions dedicadas a geracao de PDF real (Fase 1.4 do PLANO_IMPLEMENTACAO_MELHORIAS.md):
// conecta os 3 fluxos de leitura que hoje usam window.print() (extrato, informe de
// rendimentos IRPF e proposta de simulacao) ao pipeline @react-pdf/renderer que ja
// existia em src/lib/pdf mas nunca era chamado por nenhum fluxo real. O contrato
// assinado (ContratoPDF.tsx) fica de fora, propositalmente: o upload manual do admin
// continua sendo o fluxo em producao (ver item 1.4 do plano).

import { prisma } from "./prisma";
import { getSession } from "./auth";
import { getInvestorStatement, getSystemConfig } from "./actions";
import type { SimulatorInputs, BatchProjection } from "./calculations";
import {
  generateExtratoPdfBuffer,
  generateInformePdfBuffer,
  generateSimulacaoPdfBuffer,
} from "./pdf/generator";

export async function getInvestorStatementPdf() {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const statement = await getInvestorStatement(session.email);
  if (!statement) return { error: "Extrato não encontrado." };

  // Mesmo desmembramento aporte/retorno usado em StatementContainer.tsx
  const sorted = [...statement.entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const transactions: { date: string; description: string; type: string; amount: number }[] = [];
  for (const entry of sorted) {
    transactions.push({
      date: new Date(entry.date).toLocaleDateString("pt-BR"),
      description: `Aporte de Capital — ${entry.description.replace("Aporte - ", "")}`,
      type: "Aporte",
      amount: -entry.amount,
    });
    if (entry.returnVal > 0) {
      transactions.push({
        date: new Date(entry.date).toLocaleDateString("pt-BR"),
        description: `Rendimento Líquido Recebido — ${entry.description.replace("Aporte - ", "")}`,
        type: "Rendimento",
        amount: entry.returnVal,
      });
    }
  }
  transactions.reverse();

  const buffer = await generateExtratoPdfBuffer({
    userName: session.name,
    userEmail: session.email,
    transactions,
    periodo: "Todo o período",
  });

  return { success: true, data: buffer.toString("base64") };
}

export async function getInvestorTaxReportPdf() {
  const session = await getSession();
  if (!session || session.role !== "INVESTOR") return { error: "Não autorizado." };

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { name: true, cpfCnpj: true },
  });
  if (!user) return { error: "Usuário não encontrado." };

  const taxReportYear = new Date().getFullYear() - 1;
  const investments = await prisma.investment.findMany({
    where: {
      userId: session.id,
      status: { in: ["CONFIRMED", "SETTLED"] },
      createdAt: { lt: new Date(taxReportYear + 1, 0, 1) },
    },
    select: { grossReturn: true, irAmount: true, netReturn: true },
  });

  const rendimentoBruto = investments.reduce((sum, inv) => sum + (inv.grossReturn ?? 0), 0);
  const irRetido = investments.reduce((sum, inv) => sum + (inv.irAmount ?? 0), 0);
  const rendimentoLiquido = investments.reduce((sum, inv) => sum + (inv.netReturn ?? 0), 0);

  const buffer = await generateInformePdfBuffer({
    anoCalendario: taxReportYear,
    beneficiario: { nome: user.name, cpfCnpj: user.cpfCnpj ?? "—" },
    rendimentoBruto,
    irRetido,
    rendimentoLiquido,
  });

  return { success: true, data: buffer.toString("base64") };
}

export async function getSimulationProposalPdf(simulationId: string) {
  const session = await getSession();
  if (!session || (session.role !== "INVESTOR" && session.role !== "PROJECT_OWNER")) {
    return { error: "Não autorizado." };
  }

  const simulation = await prisma.simulation.findUnique({ where: { id: simulationId } });
  if (!simulation) return { error: "Simulação não encontrada." };

  const perspective = session.role === "PROJECT_OWNER" ? "OWNER" : "INVESTOR";
  const ownerField = perspective === "OWNER" ? simulation.ownerId : simulation.investorId;
  if (ownerField !== session.id) return { error: "Sem permissão." };

  const inputs = JSON.parse(simulation.inputsJson) as SimulatorInputs;
  const batches = JSON.parse(simulation.resultsJson) as BatchProjection[];

  const totals = batches.reduce(
    (acc, r) => ({
      netProfit: acc.netProfit + r.netProfit,
      investorShare: acc.investorShare + r.investorShare,
      companyShare: acc.companyShare + r.companyShare,
    }),
    { netProfit: 0, investorShare: 0, companyShare: 0 }
  );
  const finalCapital = batches[batches.length - 1]?.nextCapital ?? 0;

  const config = await getSystemConfig();

  const buffer = await generateSimulacaoPdfBuffer({
    simulationName: simulation.name,
    description: simulation.description,
    riskNotes: simulation.riskNotes,
    perspective,
    initialCapital: inputs.initialCapital,
    finalCapital,
    totalNetProfit: totals.netProfit,
    totalInvestorShare: totals.investorShare,
    totalCompanyShare: totals.companyShare,
    batches: batches.map((r) => ({
      batch: r.batch,
      maxUnits: r.maxUnits,
      capital: r.capital,
      totalImportCost: r.totalImportCost,
      grossRevenue: r.grossRevenue,
      netProfit: r.netProfit,
      investorShare: r.investorShare,
      companyShare: r.companyShare,
      nextCapital: r.nextCapital,
    })),
    createdAt: new Date(simulation.createdAt).toLocaleDateString("pt-BR"),
    companyName: config.companyName,
  });

  return { success: true, data: buffer.toString("base64") };
}
