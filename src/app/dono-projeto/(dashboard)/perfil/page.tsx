import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PerfilClient } from "./PerfilClient";

export default async function ProjectOwnerPerfilPage() {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") redirect("/login");

  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user) redirect("/login");

  return (
    <PerfilClient
      profile={{
        name: user.name,
        email: user.email,
        cpfCnpj: user.cpfCnpj,
        phone: user.phone,
        cep: user.cep,
        street: user.street,
        addressNumber: user.addressNumber,
        complement: user.complement,
        neighborhood: user.neighborhood,
        city: user.city,
        state: user.state,
        companyName: user.companyName,
        tradeName: user.tradeName,
        stateRegistration: user.stateRegistration,
        approved: user.approved,
      }}
    />
  );
}
