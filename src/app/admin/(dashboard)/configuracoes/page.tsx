import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ConfiguracoesClient } from "./ConfiguracoesClient";
import { getSystemConfig, getConfigHistory, getAuditLog } from "@/lib/actions";
import { getCategoryMappings, getDistinctProductCategories } from "@/lib/actions-market-trends";
import { prisma } from "@/lib/prisma";

export default async function ConfiguracoesPage() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/admin/login");

  const [config, historyRes, auditRes, adminUser, mappingsRes, categoriesRes] = await Promise.all([
    getSystemConfig(),
    getConfigHistory(),
    getAuditLog(),
    prisma.user.findUnique({
      where: { id: session.id },
      select: { totpEnabled: true }
    }),
    getCategoryMappings(),
    getDistinctProductCategories(),
  ]);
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
      />
    </div>
  );
}

