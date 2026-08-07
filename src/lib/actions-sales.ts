"use server";

import { z } from "zod";
import { prisma } from "./prisma";
import { adminAction } from "./safe-action";
import { revalidatePath } from "next/cache";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";
import { createWithUniqueCode } from "./unique-code";

// ==================== ADMIN - SALES ORDER MANAGEMENT ====================

const listSalesOrdersSchema = z.object({
  page: z.number().optional().default(1),
  limit: z.number().optional().default(10),
  search: z.string().optional().default(""),
  status: z.string().optional().default(""),
});

export const getSalesOrders = adminAction
  .inputSchema(listSalesOrdersSchema)
  .action(async ({ parsedInput: { page, limit, search, status } }) => {
    const skip = (page - 1) * limit;

    const where: any = {};
    if (search) {
      where.OR = [
        { orderNumber: { contains: search } },
        { customer: { name: { contains: search } } },
        { customer: { cpfCnpj: { contains: search } } },
      ];
    }
    if (status) {
      where.status = status;
    }

    const [orders, total] = await Promise.all([
      prisma.salesOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          customer: {
            select: {
              id: true,
              name: true,
              cpfCnpj: true,
              email: true,
              phone: true,
              type: true,
            },
          },
          seller: { select: { id: true, name: true } },
        },
      }),
      prisma.salesOrder.count({ where }),
    ]);

    return {
      success: true,
      data: orders,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  });

const createSalesOrderSchema = z.object({
  customerId: z.string().min(1, "Cliente é obrigatório."),
  products: z.string().min(1, "Produtos são obrigatórios."),
  totalValue: z.coerce.number().positive("Valor total deve ser positivo."),
  paymentMethod: z.string().optional(),
  notes: z.string().optional(),
});

export const createSalesOrder = adminAction
  .inputSchema(createSalesOrderSchema)
  .action(async ({ parsedInput: data, ctx: { session } }) => {
    try {
      const order = await createWithUniqueCode(
        () => `ORD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        (orderNumber) =>
          prisma.salesOrder.create({
            data: {
              orderNumber,
              customerId: data.customerId,
              products: data.products,
              totalValue: data.totalValue,
              paymentMethod: data.paymentMethod || null,
              notes: data.notes || null,
              sellerId: session.id,
              status: "RASCUNHO",
            },
          })
      );

      await logAudit(session, AUDIT.SALES_ORDER_CREATED, "SalesOrder", order.id, { orderNumber: order.orderNumber, totalValue: data.totalValue });

      revalidatePath("/admin/vendas");
      return { success: true, data: { id: order.id, orderNumber: order.orderNumber } };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Numero de pedido duplicado. Tente novamente." };
      }
      return { error: "Erro ao criar pedido de venda." };
    }
  });

const updateSalesOrderSchema = z.object({
  id: z.string().min(1),
  status: z.string().optional(),
  notes: z.string().optional(),
  paymentMethod: z.string().optional(),
  products: z.string().optional(),
  totalValue: z.coerce.number().optional(),
});

export const updateSalesOrder = adminAction
  .inputSchema(updateSalesOrderSchema)
  .action(async ({ parsedInput: { id, ...data }, ctx: { session } }) => {
    try {
      await prisma.salesOrder.update({
        where: { id },
        data,
      });

      await logAudit(session, AUDIT.SALES_ORDER_UPDATED, "SalesOrder", id, { fields: Object.keys(data) });

      revalidatePath("/admin/vendas");
      return { success: true };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Dados duplicados encontrados." };
      }
      return { error: "Erro ao atualizar pedido." };
    }
  });

export const deleteSalesOrder = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    const order = await prisma.salesOrder.findUnique({
      where: { id },
      select: { status: true },
    });

    if (!order) return { error: "Pedido nao encontrado." };

    if (order.status !== "RASCUNHO" && order.status !== "CANCELADO") {
      return {
        error: "Somente pedidos com status RASCUNHO ou CANCELADO podem ser excluidos.",
      };
    }

    await prisma.salesOrder.delete({ where: { id } });

    await logAudit(session, AUDIT.SALES_ORDER_DELETED, "SalesOrder", id);

    revalidatePath("/admin/vendas");
    return { success: true };
  });

export const cancelSalesOrder = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    const order = await prisma.salesOrder.findUnique({
      where: { id },
      select: { status: true },
    });

    if (!order) return { error: "Pedido nao encontrado." };

    if (order.status === "CANCELADO") {
      return { error: "Pedido ja esta cancelado." };
    }

    await prisma.salesOrder.update({
      where: { id },
      data: { status: "CANCELADO" },
    });

    await logAudit(session, AUDIT.SALES_ORDER_CANCELLED, "SalesOrder", id);

    revalidatePath("/admin/vendas");
    return { success: true };
  });
