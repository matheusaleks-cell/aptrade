import { redirect } from "next/navigation";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ProjectSalesPanel } from "@/components/ProjectSalesPanel";

// Atalho do tomador (pensado para o celular): registrar e acompanhar as vendas de cada projeto.
export default async function VendasTomadorPage() {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") redirect("/login");

  const projects = await prisma.fundingProject.findMany({
    where: { ownerId: session.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true },
  });

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-24 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-black text-white tracking-tight">Vendas</h1>
        <p className="text-xs text-slate-400 mt-1">
          Registre cada venda (produto, quantidade, preço e canal). O investidor e a Aptrade acompanham em tempo real.
        </p>
      </div>

      {projects.length === 0 ? (
        <div className="p-8 rounded-[24px] border border-white/[0.06] bg-white/[0.02] text-center">
          <ShoppingCart size={26} className="mx-auto text-slate-600" />
          <p className="mt-3 text-sm text-slate-400">Você ainda não tem projetos ativos.</p>
          <Link href="/dono-projeto/projetos" className="mt-2 inline-block text-xs font-semibold text-[#F5C400] hover:underline">
            Ver meus projetos
          </Link>
        </div>
      ) : (
        projects.map((p) => (
          <section key={p.id} className="space-y-3">
            {projects.length > 1 && <h2 className="text-sm font-bold text-slate-200">{p.name}</h2>}
            <ProjectSalesPanel projectId={p.id} canRegister />
          </section>
        ))
      )}
    </div>
  );
}
