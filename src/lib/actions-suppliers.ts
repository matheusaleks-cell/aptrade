"use server";

import { z } from "zod";
import { prisma } from "./prisma";
import { adminAction } from "./safe-action";
import { revalidatePath } from "next/cache";
import { logAudit } from "./audit";
import { AUDIT } from "./audit-actions";

// ==================== ADMIN - SUPPLIER CRUD ====================

export const getSuppliers = adminAction.action(async () => {
  const suppliers = await prisma.supplier.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { importLots: true } },
    },
  });

  return {
    success: true,
    data: suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      country: s.country,
      contactName: s.contactName,
      contactEmail: s.contactEmail,
      contactPhone: s.contactPhone,
      bankDetails: s.bankDetails,
      rating: s.rating,
      notes: s.notes,
      createdAt: s.createdAt,
      importLotCount: s._count.importLots,
    })),
  };
});

const supplierSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório."),
  country: z.string().min(1, "País é obrigatório."),
  contactName: z.string().optional().nullable(),
  contactEmail: z.string().optional().nullable(),
  contactPhone: z.string().optional().nullable(),
  bankDetails: z.string().optional().nullable(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  notes: z.string().optional().nullable(),
});

export const createSupplier = adminAction
  .inputSchema(supplierSchema)
  .action(async ({ parsedInput: data, ctx: { session } }) => {
    try {
      const supplier = await prisma.supplier.create({
        data: {
          name: data.name,
          country: data.country,
          contactName: data.contactName || null,
          contactEmail: data.contactEmail || null,
          contactPhone: data.contactPhone || null,
          bankDetails: data.bankDetails || null,
          rating: data.rating ?? 5,
          notes: data.notes || null,
        },
      });

      await logAudit(session, AUDIT.SUPPLIER_CREATED, "Supplier", supplier.id, { name: supplier.name });

      revalidatePath("/admin/fornecedores");
      return { success: true, data: { id: supplier.id } };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Fornecedor ja cadastrado com esses dados." };
      }
      return { error: "Erro ao criar fornecedor." };
    }
  });

const updateSupplierSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  country: z.string().optional(),
  contactName: z.string().nullable().optional(),
  contactEmail: z.string().nullable().optional(),
  contactPhone: z.string().nullable().optional(),
  bankDetails: z.string().nullable().optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  notes: z.string().nullable().optional(),
});

export const updateSupplier = adminAction
  .inputSchema(updateSupplierSchema)
  .action(async ({ parsedInput: { id, ...data }, ctx: { session } }) => {
    try {
      await prisma.supplier.update({
        where: { id },
        data,
      });

      await logAudit(session, AUDIT.SUPPLIER_UPDATED, "Supplier", id, { fields: Object.keys(data) });

      revalidatePath("/admin/fornecedores");
      return { success: true };
    } catch (e: any) {
      if (e?.code === "P2002") {
        return { error: "Dados duplicados encontrados." };
      }
      return { error: "Erro ao atualizar fornecedor." };
    }
  });

export const deleteSupplier = adminAction
  .inputSchema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput: { id }, ctx: { session } }) => {
    const lotCount = await prisma.importLot.count({
      where: { supplierId: id },
    });

    if (lotCount > 0) {
      return {
        error: `Nao e possivel excluir. Fornecedor possui ${lotCount} lote(s) vinculado(s).`,
      };
    }

    await prisma.supplier.delete({ where: { id } });

    await logAudit(session, AUDIT.SUPPLIER_DELETED, "Supplier", id);

    revalidatePath("/admin/fornecedores");
    return { success: true };
  });
