import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createCoreReturnSchema = z.object({
  workOrderId: z.string().trim().min(1, "Work Order wajib dipilih"),
  partId: z.string().trim().min(1, "Spare part wajib dipilih"),
  qtyRequired: z.coerce.number().int().min(1).default(1),
  conditionNotes: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const rows = await prisma.coreReturn.findMany({
      include: {
        workOrder: {
          select: { woNumber: true, title: true, status: true, unit: { select: { code: true } } },
        },
        part: { select: { partNumber: true, name: true, uom: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ data: rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createCoreReturnSchema.parse(body);

    const created = await prisma.coreReturn.create({
      data: {
        docNumber: generateDocNumber("CR"),
        workOrderId: parsed.workOrderId,
        partId: parsed.partId,
        qtyRequired: parsed.qtyRequired,
        status: "PENDING",
        conditionNotes: parsed.conditionNotes || null,
      },
      include: {
        workOrder: { select: { woNumber: true } },
        part: { select: { partNumber: true, name: true } },
      },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
