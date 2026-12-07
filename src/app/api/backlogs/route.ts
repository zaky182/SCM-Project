import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createBacklogSchema = z.object({
  unitId: z.string().trim().min(1, "Unit wajib dipilih"),
  title: z.string().trim().min(3, "Judul temuan backlog minimal 3 karakter"),
  description: z.string().trim().optional().nullable(),
  priority: z.enum(["P1_CRITICAL", "P2_HIGH", "P3_NORMAL"]).default("P2_HIGH"),
  reportedBy: z.string().trim().min(2, "Nama pelapor wajib diisi"),
});

export async function GET() {
  try {
    const backlogs = await prisma.backlog.findMany({
      include: {
        unit: { select: { id: true, code: true, name: true, model: true } },
        p2h: { select: { docNumber: true } },
        workOrder: { select: { woNumber: true, status: true } },
      },
      orderBy: [{ status: "asc" }, { priority: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json({ data: backlogs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createBacklogSchema.parse(body);

    const created = await prisma.backlog.create({
      data: {
        backlogNumber: generateDocNumber("BL"),
        unitId: parsed.unitId,
        title: parsed.title,
        description: parsed.description || null,
        priority: parsed.priority,
        status: "OPEN",
        reportedBy: parsed.reportedBy,
      },
      include: {
        unit: { select: { code: true, name: true } },
      },
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
