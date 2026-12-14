"use server";

import { z } from "zod";
import { prisma } from "./prisma";
import { adminAction } from "./safe-action";
import { revalidatePath } from "next/cache";
import { isValidCpfCnpj } from "./cpf-cnpj";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";
import { createUserWithInvite } from "./actions-invite";

// ==================== ADMIN - CRM / LEAD MANAGEMENT ====================

const listLeadsSchema = z.object({
  page: z.number().optional().default(1),
  limit: z.number().optional().default(10),
  search: z.string().optional().default(""),
  status: z.string().optional().default(""),
  priority: z.string().optional().default(""),
});

export const getLeads = adminAction
  .inputSchema(listLeadsSchema)
  .action(async ({ parsedInput: { page, limit, search, status, priority } }) => {
    const skip = (page - 1) * limit;

    const where: any = { isArchived: false };

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { phone: { contains: search } },
      ];
    }
    if (status) {
      where.status = status;
    }
    if (priority) {
      where.priority = priority;
    }

    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          logs: { orderBy: { createdAt: "desc" }, take: 5 },
          assignedTo: { select: { name: true, email: true } },
        },
      }),
      prisma.lead.count({ where }),
    ]);

    return {
      success: true,
      data: leads,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  });

const createLeadSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório."),
  email: z.string().optional(),
  phone: z.string().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  value: z.number().optional(),
  source: z.string().optional(),
  interests: z.string().optional(),
  taxId: z.string().optional(),
  state: z.string().optional(),
  customerType: z.string().optional(),
  notes: z.string().optional(),
  assignedToId: z.string().optional(),
});

export const createLead = adminAction
  .inputSchema(createLeadSchema)
  .action(async ({ parsedInput: data, ctx: { session } }) => {
    if (!isValidCpfCnpj(data.taxId)) {
      return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
    }

    try {
      const lead = await prisma.lead.create({
        data: {
          name: data.name,
          email: data.email || null,
          phone: data.phone || null,
          status: data.status || "NOVO",
          priority: data.priority || "MEDIA",
          value: data.value ?? null,
          source: data.source || null,
          interests: data.interests || null,
          taxId: data.taxId || null,
          state: data.state || null,
          customerType: data.customerType || null,
          notes: data.notes || null,
          assignedToId: data.assignedToId || null,
          logs: {
            create: {
              action: "Lead criado",
              userName: session.name,
            },
          },
        },
      });

      await logAudit(session, AUDIT.LEAD_CREATED, "Lead", lead.id, { name: lead.name });

      revalidatePath("/admin/crm");
      return { success: true, data: { id: lead.id } };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Lead com dados duplicados." };
      }
      return { error: "Erro ao criar lead." };
    }
  });

const updateLeadSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  value: z.number().nullable().optional(),
  source: z.string().nullable().optional(),
  interests: z.string().nullable().optional(),
  taxId: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  customerType: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  assignedToId: z.string().nullable().optional(),
});

export const updateLead = adminAction
  .inputSchema(updateLeadSchema)
  .action(async ({ parsedInput: { id, ...data }, ctx: { session } }) => {
    if (data.taxId !== undefined && !isValidCpfCnpj(data.taxId)) {
      return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
    }

    try {
      await prisma.lead.update({
        where: { id },
        data: {
          ...data,
          logs: {
            create: {
              action: "Lead atualizado",
              userName: session.name,
            },
          },
        },
      });

      await logAudit(session, AUDIT.LEAD_UPDATED, "Lead", id, { fields: Object.keys(data) });

      revalidatePath("/admin/crm");
      return { success: true };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Dados duplicados encontrados." };
      }
      return { error: "Erro ao atualizar lead." };
    }
  });

export const deleteLead = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    // Cascade deletes logs due to onDelete: Cascade in schema
    await prisma.lead.delete({ where: { id } });

    await logAudit(session, AUDIT.LEAD_DELETED, "Lead", id);

    revalidatePath("/admin/crm");
    return { success: true };
  });

export const archiveLead = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    await prisma.lead.update({
      where: { id },
      data: {
        isArchived: true,
        logs: {
          create: {
            action: "Lead arquivado",
            userName: session.name,
          },
        },
      },
    });

    await logAudit(session, AUDIT.LEAD_ARCHIVED, "Lead", id);

    revalidatePath("/admin/crm");
    return { success: true };
  });

export const convertLeadToInvestor = adminAction
  .inputSchema(z.object({ leadId: z.string().min(1) }))
  .action(async ({ parsedInput: { leadId }, ctx: { session } }) => {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
    });

    if (!lead) return { error: "Lead nao encontrado." };

    if (!lead.email) {
      return { error: "Lead precisa ter um email para ser convertido em investidor." };
    }

    // Mesmo provisionamento do cadastro do simulador: gera usuário + senha provisória,
    // devolvidos ao admin para repassar; a troca de senha é obrigatória no 1º acesso.
    const created = await createUserWithInvite({
      role: "INVESTOR",
      name: lead.name,
      email: lead.email,
      phone: lead.phone ?? undefined,
      cpfCnpj: lead.taxId ?? undefined,
    });
    if ("error" in created) return { error: created.error };

    await prisma.lead.update({
      where: { id: leadId },
      data: {
        status: "CONVERTIDO",
        logs: {
          create: {
            action: "Convertido para investidor",
            userName: session.name,
          },
        },
      },
    });

    await logAudit(session, AUDIT.LEAD_CONVERTED, "Lead", leadId, { userId: created.userId, email: lead.email });

    revalidatePath("/admin/crm");
    revalidatePath("/admin/investidores");
    return {
      success: true,
      data: {
        userId: created.userId,
        credentials: [{ role: "Investidor", name: lead.name, username: created.username, tempPassword: created.tempPassword }],
      },
    };
  });

// ==================== ADMIN - CUSTOMER MANAGEMENT ====================

const listCustomersSchema = z.object({
  page: z.number().optional().default(1),
  limit: z.number().optional().default(10),
  search: z.string().optional().default(""),
  type: z.string().optional().default(""),
});

export const getCustomers = adminAction
  .inputSchema(listCustomersSchema)
  .action(async ({ parsedInput: { page, limit, search, type } }) => {
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { cpfCnpj: { contains: search } },
        { fantasyName: { contains: search } },
      ];
    }
    if (type) {
      where.type = type;
    }

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          salesOrders: {
            select: { totalValue: true, status: true },
          },
          _count: { select: { salesOrders: true } },
        },
      }),
      prisma.customer.count({ where }),
    ]);

    const data = customers.map((c) => {
      const totalSpent = c.salesOrders
        .filter((o) => o.status !== "CANCELADO")
        .reduce((sum, o) => sum + o.totalValue, 0);

      return {
        id: c.id,
        type: c.type,
        name: c.name,
        cpfCnpj: c.cpfCnpj,
        email: c.email,
        phone: c.phone,
        state: c.state,
        city: c.city,
        address: c.address,
        cep: c.cep,
        category: c.category,
        source: c.source,
        fantasyName: c.fantasyName,
        stateRegistration: c.stateRegistration,
        responsibleName: c.responsibleName,
        notes: c.notes,
        createdAt: c.createdAt,
        totalSpent,
        ordersCount: c._count.salesOrders,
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

const createCustomerSchema = z.object({
  type: z.string().optional(),
  name: z.string().min(1, "Nome é obrigatório."),
  cpfCnpj: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  state: z.string().optional(),
  city: z.string().optional(),
  address: z.string().optional(),
  cep: z.string().optional(),
  category: z.string().optional(),
  source: z.string().optional(),
  notes: z.string().optional(),
  fantasyName: z.string().optional(),
  stateRegistration: z.string().optional(),
  responsibleName: z.string().optional(),
});

export const createCustomer = adminAction
  .inputSchema(createCustomerSchema)
  .action(async ({ parsedInput: data, ctx: { session } }) => {
    if (!isValidCpfCnpj(data.cpfCnpj)) {
      return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
    }

    try {
      const customer = await prisma.customer.create({
        data: {
          type: data.type || "B2B",
          name: data.name,
          cpfCnpj: data.cpfCnpj || null,
          email: data.email || null,
          phone: data.phone || null,
          state: data.state || null,
          city: data.city || null,
          address: data.address || null,
          cep: data.cep || null,
          category: data.category || null,
          source: data.source || null,
          notes: data.notes || null,
          fantasyName: data.fantasyName || null,
          stateRegistration: data.stateRegistration || null,
          responsibleName: data.responsibleName || null,
        },
      });

      await logAudit(session, AUDIT.CUSTOMER_CREATED, "Customer", customer.id, { name: customer.name });

      revalidatePath("/admin/crm");
      return { success: true, data: { id: customer.id } };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "CPF/CNPJ ja cadastrado." };
      }
      return { error: "Erro ao criar cliente." };
    }
  });

const updateCustomerSchema = z.object({
  id: z.string().min(1),
  type: z.string().optional(),
  name: z.string().optional(),
  cpfCnpj: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  cep: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  fantasyName: z.string().nullable().optional(),
  stateRegistration: z.string().nullable().optional(),
  responsibleName: z.string().nullable().optional(),
});

export const updateCustomer = adminAction
  .inputSchema(updateCustomerSchema)
  .action(async ({ parsedInput: { id, ...data }, ctx: { session } }) => {
    if (data.cpfCnpj !== undefined && !isValidCpfCnpj(data.cpfCnpj)) {
      return { error: "CPF/CNPJ invalido (digito verificador nao confere)." };
    }

    try {
      await prisma.customer.update({
        where: { id },
        data,
      });

      await logAudit(session, AUDIT.CUSTOMER_UPDATED, "Customer", id, { fields: Object.keys(data) });

      revalidatePath("/admin/crm");
      return { success: true };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "CPF/CNPJ ja cadastrado." };
      }
      return { error: "Erro ao atualizar cliente." };
    }
  });

export const deleteCustomer = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    const orderCount = await prisma.salesOrder.count({
      where: { customerId: id },
    });

    if (orderCount > 0) {
      return {
        error: `Nao e possivel excluir. Cliente possui ${orderCount} pedido(s) de venda vinculado(s).`,
      };
    }

    await prisma.customer.delete({ where: { id } });

    await logAudit(session, AUDIT.CUSTOMER_DELETED, "Customer", id);

    revalidatePath("/admin/crm");
    return { success: true };
  });
