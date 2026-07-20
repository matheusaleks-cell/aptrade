import { getLeadOptions, getSimulations, getUserOptions } from "@/lib/actions-simulations";
import { getSystemConfig } from "@/lib/actions";
import { SimuladorClient } from "./SimuladorClient";

export default async function SimuladorPage() {
  const [leadsRes, simulationsRes, usersRes, systemConfig] = await Promise.all([
    getLeadOptions(),
    getSimulations(),
    getUserOptions(),
    getSystemConfig(),
  ]);

  const leadOptions = "data" in leadsRes && leadsRes.data ? leadsRes.data : [];
  const savedSimulations =
    "data" in simulationsRes && simulationsRes.data ? simulationsRes.data : [];
  const userOptions = "data" in usersRes && usersRes.data ? usersRes.data : [];

  return (
    <SimuladorClient
      leadOptions={leadOptions}
      savedSimulations={savedSimulations}
      userOptions={userOptions}
      systemConfig={systemConfig}
    />
  );
}
