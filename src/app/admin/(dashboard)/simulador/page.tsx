import { getLeadOptions, getSimulations, getUserOptions, getProductCategoryOptions } from "@/lib/actions-simulations";
import { getSystemConfig } from "@/lib/actions";
import { SimuladorClient } from "./SimuladorClient";

export default async function SimuladorPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string }>;
}) {
  const { editar } = await searchParams;
  const [leadsRes, simulationsRes, usersRes, systemConfig, categoriesRes] = await Promise.all([
    getLeadOptions(),
    getSimulations(),
    getUserOptions(),
    getSystemConfig(),
    getProductCategoryOptions(),
  ]);

  const leadOptions = "data" in leadsRes && leadsRes.data ? leadsRes.data : [];
  const savedSimulations =
    "data" in simulationsRes && simulationsRes.data ? simulationsRes.data : [];
  const userOptions = "data" in usersRes && usersRes.data ? usersRes.data : [];
  const categoryOptions = "data" in categoriesRes && categoriesRes.data ? categoriesRes.data : [];

  return (
    <SimuladorClient
      leadOptions={leadOptions}
      savedSimulations={savedSimulations}
      userOptions={userOptions}
      systemConfig={systemConfig}
      categoryOptions={categoryOptions}
      editSimulationId={editar}
    />
  );
}
