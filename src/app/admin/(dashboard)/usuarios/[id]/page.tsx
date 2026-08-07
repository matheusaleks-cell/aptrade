import { getUserProfile360 } from "@/lib/actions-users";
import { getActionError } from "@/lib/safe-action-client";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { UserProfileClient } from "./UserProfileClient";

export default async function UsuarioDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getUserProfile360({ id });
  const error = getActionError(result);

  if (error || !result?.data?.data) {
    redirect("/admin/usuarios");
  }

  const user = result.data.data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/admin/usuarios" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
          <ArrowLeft size={20} className="text-gray-500" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">{user.companyName || user.name}</h1>
            <StatusBadge status={user.approved ? "APPROVED" : "PENDING"} />
            {user.totpEnabled && <StatusBadge status="CONFIRMED" />}
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {user.role === "PROJECT_OWNER" ? "Tomador" : user.role === "ADMIN" ? "Admin" : "Investidor"} · {user.email}
          </p>
        </div>
        {user.role !== "ADMIN" && (
          <Link
            href={user.role === "PROJECT_OWNER" ? `/admin/tomadores/${user.id}` : `/admin/investidores/${user.id}`}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 transition-colors"
          >
            Editar Cadastro
          </Link>
        )}
      </div>

      <UserProfileClient user={user} />
    </div>
  );
}
