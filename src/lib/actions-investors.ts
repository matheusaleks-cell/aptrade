"use server";

import { z } from "zod";
import { prisma } from "./prisma";
import { getSystemConfig } from "./actions";
import { logAudit } from "./audit";
import { adminAction } from "./safe-action";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { getDownloadUrl, uploadBuffer, deleteObject } from "./storage";
import { isValidCpfCnpj } from "./cpf-cnpj";
import { computeInvestorStats } from "./user-stats";
import { generateUniqueUsername } from "./credentials";

// ==================== ADMIN - INVESTOR CRUD ====================

const listInvestorsSchema = z.object({
  page: z.number().optional().default(1),
  limit: z.number().optional().default(10),
  search: z.string().optional().default(""),
});

export const getInvestorsAdmin = adminAction
  .inputSchema(listInvestorsSchema)
  .action(async ({ parsedInput: { page, limit, search } }) => {
    const skip = (page - 1) * limit;

    const where: any = { role: "INVESTOR" };
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { cpfCnpj: { contains: search } },
      ];
    }

    const [investors, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          investments: {
            select: {
              amount: true,
              netReturn: true,
              status: true,
              operationId: true,
              operation: { select: { projectId: true } },
            },
          },
          _count: { select: { documents: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    const data = investors.map((inv) => {
      const totalInvested = inv.investments.reduce((sum, i) => sum + i.amount, 0);
      const totalReceived = inv.investments.reduce(
        (sum, i) => sum + (i.netReturn ?? 0),
        0
      );
      const projectIds = new Set(inv.investments.map((i) => i.operation.projectId));
      return {
        id: inv.id,
        name: inv.name,
        email: inv.email,
        cpfCnpj: inv.cpfCnpj,
        phone: inv.phone,
        approved: inv.approved,
        createdAt: inv.createdAt,
        totalInvested,
        totalReceived,
        projectsCount: projectIds.size,
        documentsCount: inv._count.documents,
        lockedUntil: inv.lockedUntil,
        failedLoginAttempts: inv.failedLoginAttempts,
      };
    });

    return {
      success: true,
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  });

export const getInvestorDetail = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id } }) => {
    const investor = await prisma.user.findUnique({
      where: { id },
      include: {
        investments: {
          include: {
            operation: {
              include: {
                project: true,
                importLots: { orderBy: { createdAt: "asc" } },
                cycles: {
                  orderBy: { cycleNumber: "asc" },
                  include: { sales: { orderBy: { saleDate: "desc" } } },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        documents: { orderBy: { createdAt: "desc" } },
        kycDocuments: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!investor) return { error: "Investidor nao encontrado." };

    const { totalInvested, totalReceived, roi, activeProjects } = computeInvestorStats(investor.investments);

    return {
      success: true,
      data: {
        id: investor.id,
        name: investor.name,
        email: investor.email,
        personType: investor.personType,
        cpfCnpj: investor.cpfCnpj,
        phone: investor.phone,
        rg: investor.rg,
        address: investor.address,
        cep: investor.cep,
        street: investor.street,
        addressNumber: investor.addressNumber,
        complement: investor.complement,
        neighborhood: investor.neighborhood,
        city: investor.city,
        state: investor.state,
        companyName: investor.companyName,
        tradeName: investor.tradeName,
        stateRegistration: investor.stateRegistration,
        profession: investor.profession,
        bankName: investor.bankName,
        bankAgency: investor.bankAgency,
        bankAccount: investor.bankAccount,
        pixKey: investor.pixKey,
        bankReferences: investor.bankReferences,
        commercialRefs: investor.commercialRefs,
        approved: investor.approved,
        suitabilityResult: investor.suitabilityResult,
        suitabilityFilledAt: investor.suitabilityFilledAt,
        isQualifiedInvestor: investor.isQualifiedInvestor,
        createdAt: investor.createdAt,
        investments: investor.investments,
        documents: investor.documents.map((d) => ({
          id: d.id,
          name: d.name,
          type: d.type,
          category: d.category,
          size: d.size,
          createdAt: d.createdAt,
        })),
        kycDocuments: investor.kycDocuments,
        stats: {
          totalInvested,
          totalReceived,
          roi,
          activeProjects,
        },
      },
    };
  });

const createInvestorSchema = z.object({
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

export const createInvestor = adminAction
  .inputSchema(createInvestorSchema)
  .action(async ({ parsedInput: data }) => {
    if (!isValidCpfCnpj(data.cpfCnpj)) {
      return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
    }

    const config = await getSystemConfig();
    if (data.password.length < config.passwordMinLength) {
      return { error: `A senha deve ter pelo menos ${config.passwordMinLength} caracteres.` };
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);

    try {
      const investor = await prisma.user.create({
        data: {
          name: data.name,
          email: data.email,
          // Senha definida pelo admin é provisória: troca obrigatória no 1º acesso
          username: await generateUniqueUsername(data.name),
          mustChangePassword: true,
          password: hashedPassword,
          role: "INVESTOR",
          cpfCnpj: data.cpfCnpj || null,
          phone: data.phone || null,
          rg: data.rg || null,
          personType: data.personType || "PF",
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

      revalidatePath("/admin/investidores");
      return { success: true, data: { id: investor.id } };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Email ou CPF/CNPJ ja cadastrado." };
      }
      return { error: "Erro ao criar investidor." };
    }
  });

const updateInvestorSchema = z.object({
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
  isQualifiedInvestor: z.boolean().optional(),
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

export const updateInvestor = adminAction
  .inputSchema(updateInvestorSchema)
  .action(async ({ parsedInput: { id, ...data } }) => {
    if (data.cpfCnpj !== undefined && !isValidCpfCnpj(data.cpfCnpj)) {
      return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
    }

    try {
      await prisma.user.update({
        where: { id },
        data,
      });

      revalidatePath("/admin/investidores");
      revalidatePath(`/admin/investidores/${id}`);
      return { success: true };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Email ou CPF/CNPJ ja cadastrado." };
      }
      return { error: "Erro ao atualizar investidor." };
    }
  });

export const unlockInvestorAccount = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    await prisma.user.update({
      where: { id },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    await logAudit(session, "INVESTOR_UNLOCKED", "User", id);

    revalidatePath("/admin/investidores");
    return { success: true };
  });

export const deleteInvestor = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    const investmentCount = await prisma.investment.count({
      where: { userId: id },
    });

    if (investmentCount > 0) {
      return {
        error: `Nao e possivel excluir. Investidor possui ${investmentCount} investimento(s) vinculado(s).`,
      };
    }

    const investor = await prisma.user.findUnique({ where: { id }, select: { name: true, email: true } });
    await prisma.user.delete({ where: { id } });

    await logAudit(session, "INVESTOR_DELETED", "User", id, { name: investor?.name, email: investor?.email });

    revalidatePath("/admin/investidores");
    return { success: true };
  });

export const resetInvestorPassword = adminAction
  .inputSchema(z.object({ userId: z.string().min(1), newPassword: z.string().min(1) }))
  .action(async ({ parsedInput: { userId, newPassword }, ctx: { session } }) => {
    const config = await getSystemConfig();
    if (!newPassword || newPassword.length < config.passwordMinLength) {
      return { error: `A senha deve ter pelo menos ${config.passwordMinLength} caracteres.` };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    await logAudit(session, "INVESTOR_PASSWORD_RESET", "User", userId);

    return { success: true };
  });

export const uploadInvestorDocument = adminAction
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
    const storageKey = `users/${data.userId}/${Date.now()}-${data.name}`;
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
      },
    });

    revalidatePath(`/admin/investidores/${data.userId}`);
    return { success: true, data: { id: doc.id } };
  });

export const deleteInvestorDocument = adminAction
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
      revalidatePath(`/admin/investidores/${doc.userId}`);
    }
    revalidatePath("/admin/investidores");
    return { success: true };
  });

export const getDocumentContent = adminAction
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
