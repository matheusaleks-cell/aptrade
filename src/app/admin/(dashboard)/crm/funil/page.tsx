import { getLeads } from "@/lib/actions-crm";
import { LeadFunnelClient } from "./LeadFunnelClient";

export default async function LeadFunnelPage() {
  const result = await getLeads({ page: 1, limit: 10, search: "", status: "" });

  const leads = result?.data?.data ?? [];
  const total = result?.data?.total ?? 0;
  const page = result?.data?.page ?? 1;
  const totalPages = result?.data?.totalPages ?? 1;

  return (
    <LeadFunnelClient
      initialLeads={(leads ?? []) as any}
      initialTotal={total ?? 0}
      initialPage={page ?? 1}
      initialTotalPages={totalPages ?? 1}
    />
  );
}
