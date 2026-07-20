import { getImportLots } from "@/lib/actions-import-lots";
import { getSuppliers } from "@/lib/actions-suppliers";
import { getOperationsList } from "@/lib/actions";
import { getActionError } from "@/lib/safe-action-client";
import { ImportLotsClient } from "./ImportLotsClient";

export default async function ImportLotesPage() {
  const [lotsResult, suppliersResult, operationsResult] = await Promise.all([
    getImportLots(),
    getSuppliers(),
    getOperationsList(),
  ]);

  const lotsError = getActionError(lotsResult);
  if (lotsError) {
    return <div className="p-6 text-red-600">Erro: {lotsError}</div>;
  }

  const lots = lotsResult?.data?.data ?? [];
  const suppliers = suppliersResult?.data?.data ?? [];
  const operations = operationsResult?.data ?? [];
  const operationOptions = operations.map((op: any) => ({
    id: op.id,
    code: op.operationCode,
    projectName: op.project?.name || "",
  }));

  return (
    <ImportLotsClient
      initialLots={lots}
      suppliers={suppliers}
      operations={operationOptions}
    />
  );
}
