import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

const updatePartSchema = z.object({
  name: z.string().trim().min(2, "Nama part wajib diisi"),
  category: z.enum([
    "FAST_MOVING",
    "SLOW_MOVING",
    "CONSUMABLE",
    "MAJOR_COMPONENT",
    "TYRE",
    "LUBRICANT",
  ]),
  uom: z.string().trim().min(1),
  compatibleModels: z.string().trim().optional().nullable(),
  minStock: z.coerce.number().int().min(0),
  maxStock: z.coerce.number().int().min(0),
  reorderPoint: z.coerce.number().int().min(0),
  requiresCoreReturn: z.boolean().default(false),
  binLocationId: z.string().trim().optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updatePartSchema.parse(body);

    const updated = await prisma.part.update({
      where: { id },
      data: {
        name: parsed.name,
        category: parsed.category,
        uom: parsed.uom.toUpperCase(),
        compatibleModels: parsed.compatibleModels || null,
        minStock: parsed.minStock,
        maxStock: parsed.maxStock,
        reorderPoint: parsed.reorderPoint,
        requiresCoreReturn: parsed.requiresCoreReturn,
        binLocationId: parsed.binLocationId || null,
      },
      include: {
        binLocation: true,
        stock: true,
        interchanges: true,
      },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
