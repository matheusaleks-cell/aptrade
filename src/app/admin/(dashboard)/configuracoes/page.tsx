import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ConfiguracoesClient } from "./ConfiguracoesClient";
import { getSystemConfig, getConfigHistory, getAuditLog } from "@/lib/actions";
import { getCategoryMappings, getDistinctProductCategories } from "@/lib/actions-market-trends";
import { prisma } from "@/lib/prisma";
import { getContractTemplate } from "@/lib/actions-project-docs";
import { DEFAULT_CONTRACT_TEMPLATE, CONTRACT_VARIABLES } from "@/lib/contract-template";

export default async function ConfiguracoesPage() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/admin/login");

  const [config, historyRes, auditRes, adminUser, mappingsRes, categoriesRes, contractRes] = await Promise.all([
    getSystemConfig(),
    getConfigHistory(),
    getAuditLog(),
    prisma.user.findUnique({
      where: { id: session.id },
      select: { totpEnabled: true }
    }),
    getCategoryMappings(),
    getDistinctProductCategories(),
    getContractTemplate(),
  ]);
  const contractTemplate = {
    template: "data" in contractRes && contractRes.data ? contractRes.data.template : DEFAULT_CONTRACT_TEMPLATE,
    isDefault: "data" in contractRes && contractRes.data ? contractRes.data.isDefault : true,
    defaultTemplate: DEFAULT_CONTRACT_TEMPLATE,
    variables: CONTRACT_VARIABLES,
  };
  const history = "data" in historyRes && historyRes.data ? historyRes.data : [];
  const auditLog = "data" in auditRes && auditRes.data ? auditRes.data : [];
  const adminTotpEnabled = adminUser?.totpEnabled ?? false;
  const categoryMappings = "data" in mappingsRes && mappingsRes.data ? mappingsRes.data : [];
  const productCategories = "data" in categoriesRes && categoriesRes.data ? categoriesRes.data : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Configurações do Sistema</h1>
        <p className="text-sm text-gray-500 mt-1">
          Empresa, alíquotas fiscais, limites regulatórios, segurança, notificações e manutenção do ecossistema APTRADE.
        </p>
      </div>

      <ConfiguracoesClient
        config={config}
        history={history}
        auditLog={auditLog}
        adminTotpEnabled={adminTotpEnabled}
        categoryMappings={categoryMappings}
        productCategories={productCategories}
        contractTemplate={contractTemplate}
      />
    </div>
  );
}

