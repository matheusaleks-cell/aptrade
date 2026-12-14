"use server";

import { prisma } from "./prisma";
import { getSession } from "./auth";
import { createUserWithInvite } from "./actions-invite";

// Cadastro rápido (popup) de tomador ou investidor durante a montagem de um projeto.
// Gera usuário nome.sobrenome + senha provisória, mostrados uma única vez ao admin.
export async function quickCreatePerson(
  role: "INVESTOR" | "PROJECT_OWNER",
  person: Omit<Parameters<typeof createUserWithInvite>[0], "role">
) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Não autorizado." };
  const email = person.email.trim().toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: `Já existe um usuário com o e-mail ${person.email}.` };
  }
  const created = await createUserWithInvite({ role, ...person });
  if ("error" in created) return { error: created.error };
  const displayName = person.companyName?.trim() || person.name.trim();
  return {
    data: { id: created.userId, name: displayName, email, username: created.username, tempPassword: created.tempPassword },
  };
}
