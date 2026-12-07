import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

const updateComponentSchema = z.object({
  status: z
    .enum(["INSTALLED", "IN_WORKSHOP", "REBUILDING", "SPARE_READY", "SCRAPPED"])
    .optional(),
  unitId: z.string().trim().optional().nullable(),
  componentHm: z.coerce.number().min(0).optional(),
  resetOverhaul: z.boolean().optional(),
  notes: z.string().trim().optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateComponentSchema.parse(body);

    const existing = await prisma.unitComponent.findUniqueOrThrow({ where: { id } });

    const data: Record<string, unknown> = {};
    if (parsed.status) data.status = parsed.status;
    if (parsed.notes !== undefined) data.notes = parsed.notes || null;

    if (parsed.unitId !== undefined) {
      data.unitId = parsed.unitId || null;
      if (parsed.unitId) {
        const unit = await prisma.unit.findUnique({ where: { id: parsed.unitId } });
        data.installedAtHm = unit?.currentHm ?? null;
        if (!parsed.status) data.status = "INSTALLED";
      } else if (!parsed.status) {
        data.status = "IN_WORKSHOP";
      }
    }

    if (parsed.resetOverhaul) {
      data.componentHm = 0;
      data.status = existing.unitId ? "INSTALLED" : "SPARE_READY";
    } else if (parsed.componentHm !== undefined) {
      data.componentHm = parsed.componentHm;
    }

    const updated = await prisma.unitComponent.update({
      where: { id },
      data,
      include: { unit: { select: { code: true, name: true } } },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
