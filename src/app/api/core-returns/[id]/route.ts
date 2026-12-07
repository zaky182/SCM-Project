import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

const updateCoreSchema = z.object({
  status: z.enum(["RECEIVED_AT_WAREHOUSE", "SENT_TO_REBUILD", "SCRAPPED"]),
  returnedBy: z.string().trim().optional().nullable(),
  receivedBy: z.string().trim().optional().nullable(),
  conditionNotes: z.string().trim().optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateCoreSchema.parse(body);

    const existing = await prisma.coreReturn.findUniqueOrThrow({ where: { id } });

    const updated = await prisma.coreReturn.update({
      where: { id },
      data: {
        status: parsed.status,
        qtyReturned:
          parsed.status === "RECEIVED_AT_WAREHOUSE" ? existing.qtyRequired : existing.qtyReturned || existing.qtyRequired,
        returnedBy: parsed.returnedBy || existing.returnedBy,
        receivedBy: parsed.receivedBy || existing.receivedBy,
        conditionNotes: parsed.conditionNotes ?? existing.conditionNotes,
        returnedAt: existing.returnedAt ?? new Date(),
      },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
