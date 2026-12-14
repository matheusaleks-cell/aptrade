"use server";

import { z } from "zod";
import { prisma } from "./prisma";
import { getSession, hashPassword } from "./auth";
import { getSystemConfig } from "./actions";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";
import { adminAction } from "./safe-action";
import { revalidatePath } from "next/cache";
import { isValidCpfCnpj } from "./cpf-cnpj";
import { getDownloadUrl, uploadBuffer, deleteObject } from "./storage";
import { generateUniqueUsername } from "./credentials";

// ==================== ADMIN - PROJECT OWNER ONBOARDING ====================

async function notify(
  userId: string,
  title: string,
  message: string,
  type: string = "INFO",
  prefGate?: "notifyTransactions" | "notifyDocuments"
) {
  if (prefGate) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { notifyTransactions: true, notifyDocuments: true },
    });
    if (user && !user[prefGate]) return;
  }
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
          documents: { where: { projectId }, orderBy: { createdAt: "desc" } },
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

  if (!isValidCpfCnpj(cpfCnpj)) {
    return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
  }

  const config = await getSystemConfig();
  if (password.length < config.passwordMinLength) {
    return { error: `A senha deve ter pelo menos ${config.passwordMinLength} caracteres.` };
  }

  const hashedPassword = await hashPassword(password);

  try {
    const owner = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name,
          companyName,
          email,
          username: await generateUniqueUsername(name),
          mustChangePassword: true,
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

      await tx.fundingProject.update({
        where: { id: projectId },
        data: { ownerId: created.id },
      });

      return created;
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

  const storageKey = `projects/${data.projectId}/owners/${data.userId}/${Date.now()}-${data.name}`;
  const mimeType = data.type === "IMAGE" ? "image/jpeg" : "application/pdf";
  const buffer = Buffer.from(data.base64Data.split(",")[1] || data.base64Data, "base64");

  await uploadBuffer(storageKey, buffer, mimeType);

  const doc = await prisma.document.create({
    data: {
      name: data.name,
      type: data.type,
      category: data.category,
      size: data.size,
      storageKey,
      mimeType,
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

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { storageKey: true },
  });

  if (doc?.storageKey) {
    await deleteObject(doc.storageKey);
  }

  await prisma.document.delete({ where: { id: documentId } });

  revalidatePath(`/admin/projetos/${projectId}`);
  return { success: true };
}


export async function approveProjectOwnerAccess(userId: string, projectId: string) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return { error: "Nao autorizado." };

  // KYC+ (documental): nao permite liberar acesso sem que ao menos um documento
  // societario tenha sido enviado para revisao neste projeto especifico.
  const docCount = await prisma.document.count({ where: { userId, projectId } });
  if (docCount === 0) {
    return { error: "Nao e possivel liberar o acesso sem documentos societarios enviados para revisao." };
  }

  // Aprovacao e por projeto: cada projeto exige sua propria revisao de documentos,
  // mesmo que o tomador ja tenha sido aprovado em outro projeto anteriormente.
  await prisma.$transaction([
    prisma.fundingProject.update({
      where: { id: projectId },
      data: { ownerApproved: true },
    }),
    prisma.user.update({ where: { id: userId }, data: { approved: true } }),
  ]);

  await notify(
    userId,
    "Acesso Liberado",
    "Seu cadastro foi aprovado! Voce ja pode acessar o acompanhamento do seu projeto.",
    "INFO",
    "notifyDocuments"
  );

  await logAudit(session, "PROJECT_OWNER_ACCESS_APPROVED", "FundingProject", projectId, { userId });

  revalidatePath(`/admin/projetos/${projectId}`);
  return { success: true };
}

// ==================== PROJECT OWNER - SELF SERVICE ====================

export async function getMyOwnedProject(projectId?: string) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const where: any = { ownerId: session.id };
  if (projectId) {
    where.id = projectId;
  }

  const project = await prisma.fundingProject.findFirst({
    where,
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

export async function getMyOwnedProjects() {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const projects = await prisma.fundingProject.findMany({
    where: { ownerId: session.id },
    include: {
      operations: {
        include: {
          importLots: { orderBy: { createdAt: "asc" } },
          _count: { select: { investments: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return { success: true, data: projects };
}

export async function getMyOperationDetailTomador(operationId: string) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const operation = await prisma.fundingOperation.findFirst({
    where: {
      id: operationId,
      project: { ownerId: session.id },
    },
    include: {
      project: true,
      importLots: { orderBy: { createdAt: "asc" } },
      importCosts: true,
      cycles: {
        orderBy: { cycleNumber: "asc" },
        include: { sales: { orderBy: { saleDate: "desc" } } },
      },
      _count: { select: { investments: true } },
    },
  });

  if (!operation) return { error: "Operação não encontrada ou acesso não autorizado." };

  return { success: true, data: operation };
}

// Documentos anexados diretamente a uma operacao (invoices, packing list etc.,
// ver seção "Documentos e Invoices da Operação" em /dono-projeto/projetos/[id]).
// Diferente de getMyCompanyDocumentContent, esses Document nao tem userId setado
// (sao ligados por operationId), entao a checagem de posse passa pelo dono do projeto.
export async function getMyOperationDocumentContent(documentId: string) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      base64Data: true,
      storageKey: true,
      name: true,
      operation: { select: { project: { select: { ownerId: true } } } },
    },
  });

  if (!doc || doc.operation?.project.ownerId !== session.id) {
    return { error: "Documento nao encontrado." };
  }

  if (doc.storageKey) {
    const downloadUrl = await getDownloadUrl(doc.storageKey);
    return { downloadUrl, name: doc.name };
  }

  return { base64Data: doc.base64Data ?? undefined, name: doc.name };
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
    select: { base64Data: true, storageKey: true, name: true, userId: true },
  });

  if (!doc || doc.userId !== session.id) return { error: "Documento nao encontrado." };

  if (doc.storageKey) {
    const downloadUrl = await getDownloadUrl(doc.storageKey);
    return { downloadUrl, name: doc.name };
  }

  return { base64Data: doc.base64Data ?? undefined, name: doc.name };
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

  const storageKey = `projects/${project?.id || "unknown"}/owners/${session.id}/${Date.now()}-${data.name}`;
  const mimeType = data.type === "IMAGE" ? "image/jpeg" : "application/pdf";
  const buffer = Buffer.from(data.base64Data.split(",")[1] || data.base64Data, "base64");

  await uploadBuffer(storageKey, buffer, mimeType);

  const doc = await prisma.document.create({
    data: {
      name: data.name,
      type: data.type,
      category: data.category,
      size: data.size,
      storageKey,
      mimeType,
      userId: session.id,
      projectId: project?.id,
    },
  });

  await logAudit(session, AUDIT.OWNER_DOCUMENT_UPLOADED, "Document", doc.id, { name: data.name, category: data.category });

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

  if (data.cpfCnpj !== undefined && !isValidCpfCnpj(data.cpfCnpj)) {
    return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
  }

  try {
    await prisma.user.update({ where: { id: session.id }, data });
  } catch (e: any) {
    if (e?.code === "P2002") return { error: "CNPJ/CPF ja cadastrado em outra conta." };
    return { error: "Erro ao salvar dados." };
  }

  await logAudit(session, AUDIT.OWNER_PROFILE_UPDATED, "User", session.id);

  revalidatePath("/dono-projeto/perfil");
  return { success: true };
}

export async function deleteMyCompanyDocument(documentId: string) {
  const session = await getSession();
  if (!session || session.role !== "PROJECT_OWNER") return { error: "Nao autorizado." };

  const doc = await prisma.document.findUnique({ where: { id: documentId }, select: { userId: true, storageKey: true, name: true } });
  if (!doc || doc.userId !== session.id) return { error: "Documento nao encontrado." };

  if (doc.storageKey) {
    await deleteObject(doc.storageKey);
  }

  await prisma.document.delete({ where: { id: documentId } });

  await logAudit(session, AUDIT.OWNER_DOCUMENT_DELETED, "Document", documentId, { name: doc.name });

  revalidatePath("/dono-projeto/documentos");
  return { success: true };
}


// ==================== ADMIN - PROJECT OWNER DIRECT CRUD ====================

const listProjectOwnersSchema = z.object({
  page: z.number().optional().default(1),
  limit: z.number().optional().default(10),
  search: z.string().optional().default(""),
});

export const getProjectOwnersAdmin = adminAction
  .inputSchema(listProjectOwnersSchema)
  .action(async ({ parsedInput: { page, limit, search } }) => {
  const skip = (page - 1) * limit;

  const where: any = { role: "PROJECT_OWNER" };
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { email: { contains: search } },
      { cpfCnpj: { contains: search } },
      { companyName: { contains: search } },
    ];
  }

  const [owners, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        ownedProjects: {
          select: {
            id: true,
            name: true,
            status: true,
            operations: { select: { id: true, operationCode: true, status: true } },
          },
        },
        _count: { select: { documents: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  const data = owners.map((o) => ({
    id: o.id,
    name: o.name,
    email: o.email,
    cpfCnpj: o.cpfCnpj,
    companyName: o.companyName,
    tradeName: o.tradeName,
    phone: o.phone,
    approved: o.approved,
    createdAt: o.createdAt,
    projects: o.ownedProjects,
    projectsCount: o.ownedProjects.length,
    documentsCount: o._count.documents,
    lockedUntil: o.lockedUntil,
    failedLoginAttempts: o.failedLoginAttempts,
  }));

  return {
    success: true,
    data,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
  });

export const getProjectOwnerDetail = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id } }) => {
  const owner = await prisma.user.findUnique({
    where: { id },
    include: {
      ownedProjects: {
        include: {
          operations: { 
            orderBy: { createdAt: "desc" },
            include: {
              importLots: { orderBy: { createdAt: "asc" } },
              cycles: {
                orderBy: { cycleNumber: "asc" },
                include: { sales: { orderBy: { saleDate: "desc" } } },
              },
            }
          },
        },
      },
      documents: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!owner || owner.role !== "PROJECT_OWNER") return { error: "Tomador nao encontrado." };

  return {
    success: true,
    data: {
      id: owner.id,
      name: owner.name,
      email: owner.email,
      personType: owner.personType,
      cpfCnpj: owner.cpfCnpj,
      phone: owner.phone,
      rg: owner.rg,
      address: owner.address,
      cep: owner.cep,
      street: owner.street,
      addressNumber: owner.addressNumber,
      complement: owner.complement,
      neighborhood: owner.neighborhood,
      city: owner.city,
      state: owner.state,
      companyName: owner.companyName,
      tradeName: owner.tradeName,
      stateRegistration: owner.stateRegistration,
      profession: owner.profession,
      bankName: owner.bankName,
      bankAgency: owner.bankAgency,
      bankAccount: owner.bankAccount,
      pixKey: owner.pixKey,
      bankReferences: owner.bankReferences,
      commercialRefs: owner.commercialRefs,
      approved: owner.approved,
      createdAt: owner.createdAt,
      projects: owner.ownedProjects,
      documents: owner.documents.map((d) => ({
        id: d.id,
        name: d.name,
        type: d.type,
        category: d.category,
        size: d.size,
        createdAt: d.createdAt,
      })),
    },
  };
  });

const createProjectOwnerDirectSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório."),
  email: z.string().min(1, "E-mail é obrigatório."),
  password: z.string().min(1, "Senha é obrigatória."),
  cpfCnpj: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  rg: z.string().optional().nullable(),
  personType: z.string().optional(),
  address: z.string().optional().nullable(),
  cep: z.string().optional().nullable(),
  street: z.string().optional().nullable(),
  addressNumber: z.string().optional().nullable(),
  complement: z.string().optional().nullable(),
  neighborhood: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  companyName: z.string().optional().nullable(),
  tradeName: z.string().optional().nullable(),
  stateRegistration: z.string().optional().nullable(),
  profession: z.string().optional().nullable(),
  bankName: z.string().optional().nullable(),
  bankAgency: z.string().optional().nullable(),
  bankAccount: z.string().optional().nullable(),
  pixKey: z.string().optional().nullable(),
  approved: z.boolean().optional(),
});

export const createProjectOwnerDirect = adminAction
  .inputSchema(createProjectOwnerDirectSchema)
  .action(async ({ parsedInput: data }) => {
  if (!isValidCpfCnpj(data.cpfCnpj)) {
    return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
  }

  const config = await getSystemConfig();
  if (data.password.length < config.passwordMinLength) {
    return { error: `A senha deve ter pelo menos ${config.passwordMinLength} caracteres.` };
  }

  const hashedPassword = await hashPassword(data.password);

  try {
    const owner = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        username: await generateUniqueUsername(data.name),
        mustChangePassword: true,
        password: hashedPassword,
        role: "PROJECT_OWNER",
        cpfCnpj: data.cpfCnpj || null,
        phone: data.phone || null,
        rg: data.rg || null,
        personType: data.personType || "PJ",
        address: data.address || null,
        cep: data.cep || null,
        street: data.street || null,
        addressNumber: data.addressNumber || null,
        complement: data.complement || null,
        neighborhood: data.neighborhood || null,
        city: data.city || null,
        state: data.state || null,
        companyName: data.companyName || null,
        tradeName: data.tradeName || null,
        stateRegistration: data.stateRegistration || null,
        profession: data.profession || null,
        bankName: data.bankName || null,
        bankAgency: data.bankAgency || null,
        bankAccount: data.bankAccount || null,
        pixKey: data.pixKey || null,
        approved: data.approved ?? false,
      },
    });

    revalidatePath("/admin/tomadores");
    return { success: true, data: { id: owner.id } };
  } catch (e: any) {
    if (e?.code === "P2002") {
      return { error: "Email ou CPF/CNPJ ja cadastrado." };
    }
    return { error: "Erro ao criar tomador." };
  }
  });

const updateProjectOwnerSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  email: z.string().optional(),
  cpfCnpj: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  rg: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  profession: z.string().nullable().optional(),
  bankName: z.string().nullable().optional(),
  bankAgency: z.string().nullable().optional(),
  bankAccount: z.string().nullable().optional(),
  pixKey: z.string().nullable().optional(),
  bankReferences: z.string().nullable().optional(),
  commercialRefs: z.string().nullable().optional(),
  approved: z.boolean().optional(),
  personType: z.string().optional(),
  cep: z.string().nullable().optional(),
  street: z.string().nullable().optional(),
  addressNumber: z.string().nullable().optional(),
  complement: z.string().nullable().optional(),
  neighborhood: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  companyName: z.string().nullable().optional(),
  tradeName: z.string().nullable().optional(),
  stateRegistration: z.string().nullable().optional(),
});

export const updateProjectOwner = adminAction
  .inputSchema(updateProjectOwnerSchema)
  .action(async ({ parsedInput: { id, ...data } }) => {
  if (data.cpfCnpj !== undefined && !isValidCpfCnpj(data.cpfCnpj)) {
    return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
  }

  try {
    await prisma.user.update({
      where: { id },
      data,
    });

    revalidatePath("/admin/tomadores");
    revalidatePath(`/admin/tomadores/${id}`);
    return { success: true };
  } catch (e: any) {
    if (e?.code === "P2002") {
      return { error: "Email ou CPF/CNPJ ja cadastrado." };
    }
    return { error: "Erro ao atualizar tomador." };
  }
  });

export const unlockProjectOwnerAccount = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
  await prisma.user.update({
    where: { id },
    data: { failedLoginAttempts: 0, lockedUntil: null },
  });

  await logAudit(session, "PROJECT_OWNER_UNLOCKED", "User", id);

  revalidatePath("/admin/tomadores");
  return { success: true };
  });

export const deleteProjectOwner = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
  const projectCount = await prisma.fundingProject.count({
    where: { ownerId: id },
  });

  if (projectCount > 0) {
    return {
      error: `Nao e possivel excluir. Tomador possui ${projectCount} projeto(s) vinculado(s).`,
    };
  }

  const owner = await prisma.user.findUnique({ where: { id }, select: { name: true, email: true } });
  await prisma.user.delete({ where: { id } });

  await logAudit(session, "PROJECT_OWNER_DELETED", "User", id, { name: owner?.name, email: owner?.email });

  revalidatePath("/admin/tomadores");
  return { success: true };
  });

export const resetProjectOwnerPassword = adminAction
  .inputSchema(z.object({ userId: z.string().min(1), newPassword: z.string().min(1) }))
  .action(async ({ parsedInput: { userId, newPassword }, ctx: { session } }) => {
  const config = await getSystemConfig();
  if (!newPassword || newPassword.length < config.passwordMinLength) {
    return { error: `A senha deve ter pelo menos ${config.passwordMinLength} caracteres.` };
  }

  const hashedPassword = await hashPassword(newPassword);

  await prisma.user.update({
    where: { id: userId },
    data: { password: hashedPassword },
  });

  await logAudit(session, "PROJECT_OWNER_PASSWORD_RESET", "User", userId);

  return { success: true };
  });

export const uploadProjectOwnerDocumentAdmin = adminAction
  .inputSchema(
    z.object({
      userId: z.string().min(1),
      name: z.string().min(1),
      type: z.string().min(1),
      category: z.string().min(1),
      size: z.string(),
      base64Data: z.string().min(1),
    })
  )
  .action(async ({ parsedInput: data }) => {
  const project = await prisma.fundingProject.findFirst({ where: { ownerId: data.userId } });

  const storageKey = `projects/${project?.id || "unknown"}/owners/${data.userId}/${Date.now()}-${data.name}`;
  const mimeType = data.type === "IMAGE" ? "image/jpeg" : "application/pdf";
  const buffer = Buffer.from(data.base64Data.split(",")[1] || data.base64Data, "base64");

  await uploadBuffer(storageKey, buffer, mimeType);

  const doc = await prisma.document.create({
    data: {
      name: data.name,
      type: data.type,
      category: data.category,
      size: data.size,
      storageKey,
      mimeType,
      userId: data.userId,
      projectId: project?.id || null,
    },
  });

  revalidatePath(`/admin/tomadores/${data.userId}`);
  return { success: true, data: { id: doc.id } };
  });

export const deleteProjectOwnerDocumentAdmin = adminAction
  .inputSchema(z.object({ documentId: z.string().min(1) }))
  .action(async ({ parsedInput: { documentId } }) => {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { userId: true, storageKey: true },
  });

  if (doc?.storageKey) {
    await deleteObject(doc.storageKey);
  }

  await prisma.document.delete({ where: { id: documentId } });

  if (doc?.userId) {
    revalidatePath(`/admin/tomadores/${doc.userId}`);
  }
  revalidatePath("/admin/tomadores");
  return { success: true };
  });

export const getProjectOwnerDocumentContentAdmin = adminAction
  .inputSchema(z.object({ documentId: z.string().min(1) }))
  .action(async ({ parsedInput: { documentId } }) => {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { base64Data: true, storageKey: true, name: true, type: true },
  });

  if (!doc) return { error: "Documento nao encontrado." };

  if (doc.storageKey) {
    const downloadUrl = await getDownloadUrl(doc.storageKey);
    return { success: true, data: { downloadUrl, name: doc.name, type: doc.type } };
  }

  return { success: true, data: { base64Data: doc.base64Data ?? undefined, name: doc.name, type: doc.type } };
  });


