import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

const updateTyreSchema = z.object({
  treadDepthMm: z.coerce.number().min(0).optional(),
  totalHm: z.coerce.number().min(0).optional(),
  unitId: z.string().trim().optional().nullable(),
  position: z.string().trim().optional().nullable(),
  status: z.enum(["MOUNTED", "SPARE", "RETREAD", "SCRAP"]).optional(),
  scrapReason: z.string().trim().optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateTyreSchema.parse(body);

    const data: Record<string, unknown> = {};
    if (parsed.treadDepthMm !== undefined) data.treadDepthMm = parsed.treadDepthMm;
    if (parsed.totalHm !== undefined) data.totalHm = parsed.totalHm;
    if (parsed.position !== undefined) data.position = parsed.position ? parsed.position.toUpperCase() : null;
    if (parsed.status) {
      data.status = parsed.status;
      if (parsed.status === "SCRAP" || parsed.status === "RETREAD" || parsed.status === "SPARE") {
        data.unitId = null;
        data.position = null;
      }
    }
    if (parsed.unitId !== undefined && (!parsed.status || parsed.status === "MOUNTED")) {
      data.unitId = parsed.unitId || null;
      if (parsed.unitId) {
        data.status = "MOUNTED";
      }
    }
    if (parsed.scrapReason !== undefined) data.scrapReason = parsed.scrapReason || null;

    const updated = await prisma.tyre.update({
      where: { id },
      data,
      include: { unit: { select: { code: true, name: true } } },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
