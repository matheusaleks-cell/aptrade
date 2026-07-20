import { getSuppliers } from "@/lib/actions-suppliers";
import { getActionError } from "@/lib/safe-action-client";
import { SuppliersClient } from "./SuppliersClient";

export default async function FornecedoresPage() {
  const result = await getSuppliers();
  const error = getActionError(result);

  if (error) {
    return (
      <div className="p-6 text-red-600">Erro: {error}</div>
    );
  }

  const suppliers = result?.data?.data ?? [];

  return <SuppliersClient initialSuppliers={suppliers} />;
}
