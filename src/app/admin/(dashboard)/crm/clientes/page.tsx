import { getCustomers } from "@/lib/actions-crm";
import { getActionError } from "@/lib/safe-action-client";
import { ClientesClient } from "./ClientesClient";

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; type?: string }>;
}) {
  const params = await searchParams;
  const page = parseInt(params.page || "1");
  const search = params.search || "";
  const type = params.type || "";

  const result = await getCustomers({ page, limit: 20, search, type });
  const error = getActionError(result);
  if (error) return <p className="p-6 text-red-500">{error}</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Clientes</h1>
        <p className="text-sm text-gray-500 mt-1">Cadastro de compradores B2B e B2C</p>
      </div>
      <ClientesClient
        customers={result?.data?.data ?? []}
        total={result?.data?.total ?? 0}
        page={page}
        search={search}
        typeFilter={type}
      />
    </div>
  );
}
