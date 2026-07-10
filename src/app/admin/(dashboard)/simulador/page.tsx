import { getLeadOptions, getSimulations } from "@/lib/actions-simulations";
import { SimuladorClient } from "./SimuladorClient";

export default async function SimuladorPage() {
  const [leadsRes, simulationsRes] = await Promise.all([
    getLeadOptions(),
    getSimulations(),
  ]);

  const leadOptions = "data" in leadsRes && leadsRes.data ? leadsRes.data : [];
  const savedSimulations =
    "data" in simulationsRes && simulationsRes.data ? simulationsRes.data : [];

  return (
    <SimuladorClient leadOptions={leadOptions} savedSimulations={savedSimulations} />
  );
}
