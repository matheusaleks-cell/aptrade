import { getProjectOwnerDetail } from "@/lib/actions-project-owner";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Briefcase, TrendingUp } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatBRL } from "@/lib/calculations";
import { TomadorDetailClient } from "./TomadorDetailClient";
import { prisma } from "@/lib/prisma";

export default async function TomadorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getProjectOwnerDetail(id);

  if (!result || "error" in result) {
    redirect("/admin/tomadores");
  }

  const owner = result.data;

  // Calcula estatísticas do Tomador a partir do banco
  const projects = await prisma.fundingProject.findMany({
    where: { ownerId: id },
    include: {
      operations: {
        include: {
          cycles: true,
        },
      },
    },
  });

  const activeProjectsCount = projects.filter((p) => p.status === "ACTIVE").length;
  const activeOpsCount = projects.reduce(
    (sum, p) => sum + p.operations.filter((op) => op.status === "ACTIVE" || op.status === "OPEN").length,
    0
  );

  let totalGrossRevenue = 0;
  let totalCompanyShare = 0;

  projects.forEach((p) => {
    p.operations.forEach((op) => {
      op.cycles.forEach((c) => {
        if (c.status === "COMPLETED") {
          totalGrossRevenue += c.grossRevenue;
          totalCompanyShare += c.companyShare;
        }
      });
    });
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/admin/tomadores"
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft size={20} className="text-gray-500" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">{owner.companyName || owner.name}</h1>
            <StatusBadge status={owner.approved ? "APPROVED" : "PENDING"} />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            Responsável: {owner.name} · {owner.email}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-gray-400 mb-1">Faturamento Bruto (Ciclos Finalizados)</p>
          <p className="text-lg font-bold text-gray-900">
            {formatBRL(totalGrossRevenue)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-gray-400 mb-1">Total Recebido (Fatia do Tomador)</p>
          <p className="text-lg font-bold text-emerald-600">
            {formatBRL(totalCompanyShare)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-gray-400 mb-1">Projetos Ativos</p>
          <p className="text-lg font-bold text-gray-900">
            {activeProjectsCount}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs font-medium text-gray-400 mb-1">Operações em Andamento</p>
          <p className="text-lg font-bold text-gray-900">
            {activeOpsCount}
          </p>
        </div>
      </div>

      <TomadorDetailClient owner={owner} />
    </div>
  );
}
