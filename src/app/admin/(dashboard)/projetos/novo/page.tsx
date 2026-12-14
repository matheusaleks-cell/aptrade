import { getUserOptions, getProductCategoryOptions } from "@/lib/actions-simulations";
import { NovoProjetoWizard } from "./NovoProjetoWizard";
import { getSystemConfig } from "@/lib/actions";

export default async function NovoProjetoPage() {
  const [usersRes, categoriesRes, config] = await Promise.all([getUserOptions(), getProductCategoryOptions(), getSystemConfig()]);
  const defaultAptradePct = (config as { aptradeSharePct?: number }).aptradeSharePct ?? 0.1;
  const owners =
    "data" in usersRes && usersRes.data
      ? usersRes.data.filter((u) => u.role === "PROJECT_OWNER").map((u) => ({ id: u.id, name: u.name, email: u.email }))
      : [];
  const investors =
    "data" in usersRes && usersRes.data
      ? usersRes.data.filter((u) => u.role === "INVESTOR").map((u) => ({ id: u.id, name: u.name, email: u.email }))
      : [];
  const categories = "data" in categoriesRes && categoriesRes.data ? categoriesRes.data : [];

  return <NovoProjetoWizard owners={owners} investors={investors} categories={categories} defaultAptradePct={defaultAptradePct} />;
}
