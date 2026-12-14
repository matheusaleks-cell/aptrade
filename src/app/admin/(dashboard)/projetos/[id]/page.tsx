import { getProjectOwnerOnboarding } from "@/lib/actions-project-owner";
import { getSystemConfig } from "@/lib/actions";
import { getProjectTimeline } from "@/lib/actions-timeline";
import { parseDocCategories } from "@/lib/doc-categories";
import { OwnerOnboardingPanel } from "./OwnerOnboardingPanel";
import { RiskRatingPanel } from "./RiskRatingPanel";
import { ProjectDocumentsPanel } from "./ProjectDocumentsPanel";
import { ProjectProductsPanel } from "./ProjectProductsPanel";
import { ProfitSplitPanel } from "./ProfitSplitPanel";
import { ProjectTimeline } from "@/components/ProjectTimeline";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { FolderOpen, Ship, Clock } from "lucide-react";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [res, systemConfig, timelineRes] = await Promise.all([
    getProjectOwnerOnboarding(id),
    getSystemConfig(),
    getProjectTimeline(id),
  ]);

  if ("error" in res) notFound();
  const project = res.data;
  const timelineEvents = "data" in timelineRes && timelineRes.data ? timelineRes.data : [];
  const docCategories = parseDocCategories(systemConfig.ownerDocCategories, [
    "Contrato Social",
    "Comprovante de Endereço",
    "Societário",
    "Outros",
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
        <p className="text-sm text-gray-500 mt-1">
          {[
            project.ncm ? `NCM ${project.ncm}` : null,
            project.productCategory && project.productCategory !== project.ncm && project.productCategory !== "Importacao" ? project.productCategory : null,
            project.originCountry ? `Origem: ${project.originCountry}` : null,
          ].filter(Boolean).join(" · ") || "—"}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Ship size={18} className="text-gray-500" />
          <h3 className="text-sm font-semibold text-gray-700">Operações</h3>
        </div>
        {project.operations.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhuma operação vinculada ainda.</p>
        ) : (
          <div className="space-y-2">
            {project.operations.map((op) => (
              <div
                key={op.id}
                className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg border border-gray-100"
              >
                <span className="text-sm font-medium text-gray-700">{op.operationCode}</span>
                <StatusBadge status={op.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      <ProfitSplitPanel
        projectId={project.id}
        initialAptradePct={project.aptradeSharePct ?? 0}
        initialInvestorPct={project.profitSplitPct}
      />

      <ProjectProductsPanel projectId={project.id} />

      <ProjectDocumentsPanel projectId={project.id} />

      <RiskRatingPanel
        projectId={project.id}
        initialRiskLevel={project.riskLevel}
        initialOwnerRating={project.ownerRating}
      />

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <FolderOpen size={18} className="text-gray-500" />
          <h3 className="text-sm font-semibold text-gray-700">
            Cadastro do tomador (empresa)
          </h3>
        </div>
        <OwnerOnboardingPanel
          projectId={project.id}
          owner={project.owner}
          ownerApproved={project.ownerApproved}
          docCategories={docCategories}
        />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Clock size={18} className="text-gray-500" />
          <h3 className="text-sm font-semibold text-gray-700">Linha do Tempo do Projeto</h3>
        </div>
        <ProjectTimeline projectId={project.id} events={timelineEvents} canPost />
      </div>
    </div>
  );
}
