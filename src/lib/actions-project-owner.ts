"use server";

import { prisma } from "./prisma";
import { getSession, hashPassword } from "./auth";
import { revalidatePath } from "next/cache";

// ==================== ADMIN - PROJECT OWNER ONBOARDING ====================

async function notify(userId: string, title: string, message: string, type: string = "INFO") {
  await prisma.notification.create({ data: { userId, title, message, type } });
}

export async function getProjectOwners() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  const owners = await prisma.user.findMany({
    where: { role: "PROJECT_OWNER" },
    include: {
      ownedProjects: { select: { id: true, name: true, status: true } },
      _count: { select: { documents: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return {
    success: true,
    data: owners.map((o) => ({
      id: o.id,
      name: o.name,
      companyName: o.companyName,
      email: o.email,
      cpfCnpj: o.cpfCnpj,
      approved: o.approved,
      createdAt: o.createdAt,
      documentCount: o._count.documents,
      projects: o.ownedProjects,
    })),
  };
}

export async function getProjectOwnerOnboarding(projectId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  const project = await prisma.fundingProject.findUnique({
    where: { id: projectId },
    include: {
      operations: { select: { id: true, operationCode: true, status: true } },
      owner: {
        select: {
          id: true,
          name: true,
          companyName: true,
          email: true,
          cpfCnpj: true,
          phone: true,
          address: true,
          approved: true,
          documents: { orderBy: { createdAt: "desc" } },
        },
      },
    },
  });

  if (!project) return { error: "Projeto nao encontrado." };

  return { success: true, data: project };
}

export async function createProjectOwnerAccount(projectId: string, formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  const project = await prisma.fundingProject.findUnique({ where: { id: projectId } });
  if (!project) return { error: "Projeto nao encontrado." };
  if (project.ownerId) return { error: "Este projeto ja possui um dono cadastrado." };

  const companyName = formData.get("companyName") as string;
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const cpfCnpj = (formData.get("cpfCnpj") as string) || null;
  const phone = (formData.get("phone") as string) || null;
  const address = (formData.get("address") as string) || null;
  const tradeName = (formData.get("tradeName") as string) || null;
  const stateRegistration = (formData.get("stateRegistration") as string) || null;
  const cep = (formData.get("cep") as string) || null;
  const street = (formData.get("street") as string) || null;
  const addressNumber = (formData.get("addressNumber") as string) || null;
  const complement = (formData.get("complement") as string) || null;
  const neighborhood = (formData.get("neighborhood") as string) || null;
  const city = (formData.get("city") as string) || null;
  const state = (formData.get("state") as string) || null;

  if (!companyName || !name || !email || !password) {
    return { error: "Empresa, nome do responsavel, email e senha sao obrigatorios." };
  }

  const hashedPassword = await hashPassword(password);

  try {
    const owner = await prisma.user.create({
      data: {
        name,
        companyName,
        email,
        password: hashedPassword,
        role: "PROJECT_OWNER",
        personType: "PJ",
        cpfCnpj: cpfCnpj || null,
        phone,
        address,
        tradeName,
        stateRegistration,
        cep,
        street,
        addressNumber,
        complement,
        neighborhood,
        city,
        state,
        approved: false,
      },
    });

    await prisma.fundingProject.update({
      where: { id: projectId },
      data: { ownerId: owner.id },
    });

    revalidatePath(`/admin/projetos/${projectId}`);
    return { success: true, data: { id: owner.id } };
  } catch (e: any) {
    if (e?.code === "P2002") {
      return { error: "Email ou CPF/CNPJ ja cadastrado." };
    }
    return { error: "Erro ao criar conta do tomador." };
  }
}


export async function uploadOwnerDocument(data: {
  userId: string;
  projectId: string;
  name: string;
  type: string;
  category: string;
  size: string;
  base64Data: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  const doc = await prisma.document.create({
    data: {
      name: data.name,
      type: data.type,
      category: data.category,
      size: data.size,
      base64Data: data.base64Data,
      userId: data.userId,
      projectId: data.projectId,
    },
  });

  revalidatePath(`/admin/projetos/${data.projectId}`);
  return { success: true, data: { id: doc.id } };
}

export async function deleteOwnerDocument(documentId: string, projectId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  await prisma.document.delete({ where: { id: documentId } });

  revalidatePath(`/admin/projetos/${projectId}`);
  return { success: true };
}

export async function approveProjectOwnerAccess(userId: string, projectId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  await prisma.user.update({ where: { id: userId }, data: { approved: true } });

  await notify(
    userId,
    "Acesso Liberado",
    "Seu cadastro foi aprovado! Voce ja pode acessar o acompanhamento do seu projeto.",
    "INFO"
  );

  revalidatePath(`/admin/projetos/${projectId}`);
  return { success: true };
}

// ==================== PROJECT OWNER - SELF SERVICE ====================

export async function getMyOwnedProject() {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const project = await prisma.fundingProject.findFirst({
    where: { ownerId: session.id },
    include: {
      operations: {
        include: {
          importLots: { orderBy: { createdAt: "asc" } },
          importCosts: true,
          cycles: {
            orderBy: { cycleNumber: "asc" },
            include: { sales: { orderBy: { saleDate: "desc" } } },
          },
          _count: { select: { investments: true } },
        },
      },
    },
  });

  return { success: true, data: project };
}

export async function getMyCompanyDocuments() {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const documents = await prisma.document.findMany({
    where: { userId: session.id },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, data: documents };
}

export async function getMyCompanyDocumentContent(documentId: string) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { base64Data: true, name: true, userId: true },
  });

  if (!doc || doc.userId !== session.id) return { error: "Documento nao encontrado." };
  return { base64Data: doc.base64Data, name: doc.name };
}

export async function uploadMyCompanyDocument(data: {
  name: string;
  type: string;
  category: string;
  size: string;
  base64Data: string;
}) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const project = await prisma.fundingProject.findFirst({ where: { ownerId: session.id } });

  await prisma.document.create({
    data: { ...data, userId: session.id, projectId: project?.id },
  });

  revalidatePath("/dono-projeto/documentos");
  return { success: true };
}

export async function updateMyOwnerProfile(data: {
  phone?: string | null;
  cpfCnpj?: string | null;
  cep?: string | null;
  street?: string | null;
  addressNumber?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  companyName?: string | null;
  tradeName?: string | null;
  stateRegistration?: string | null;
}) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  try {
    await prisma.user.update({ where: { id: session.id }, data });
  } catch (e: any) {
    if (e?.code === "P2002") return { error: "CNPJ/CPF ja cadastrado em outra conta." };
    return { error: "Erro ao salvar dados." };
  }

  revalidatePath("/dono-projeto/perfil");
  return { success: true };
}

export async function deleteMyCompanyDocument(documentId: string) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc || doc.userId !== session.id) return { error: "Documento nao encontrado." };

  await prisma.document.delete({ where: { id: documentId } });

  revalidatePath("/dono-projeto/documentos");
  return { success: true };
}
