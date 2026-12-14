import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { TwoFactorPanel } from "@/components/account/TwoFactorPanel";
import { ShieldCheck } from "lucide-react";

export default async function AdminSegurancaPage() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") redirect("/admin/login");

  const admin = await prisma.user.findUnique({
    where: { id: session.id },
    select: { totpEnabled: true },
  });

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-gray-100 rounded-xl">
          <ShieldCheck size={18} className="text-gray-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Segurança da Conta</h1>
          <p className="text-sm text-gray-500">
            Recomendamos fortemente ativar a autenticação de duas etapas em todas as contas de administrador.
          </p>
        </div>
      </div>

      <TwoFactorPanel initialEnabled={admin?.totpEnabled ?? false} redirectOnActivate="/admin" />
    </div>
  );
}
