import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

const convertSchema = z.object({
  openedBy: z.string().trim().min(2, "Nama planner wajib diisi"),
  assignedMechanic: z.string().trim().optional().nullable(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = convertSchema.parse(body);

    const result = await prisma.$transaction(async (tx) => {
      const backlog = await tx.backlog.findUniqueOrThrow({
        where: { id },
        include: { unit: true },
      });

      if (backlog.status !== "OPEN") {
        throw new Error("Backlog ini sudah dikonversi atau ditutup.");
      }

      const wo = await tx.workOrder.create({
        data: {
          woNumber: generateDocNumber("WO"),
          unitId: backlog.unitId,
          type: "BACKLOG",
          priority: backlog.priority === "P1_CRITICAL" ? "CRITICAL" : backlog.priority === "P2_HIGH" ? "HIGH" : "NORMAL",
          status: "OPEN",
          title: `[${backlog.backlogNumber}] ${backlog.title}`,
          description: backlog.description,
          hmAtOpen: backlog.unit.currentHm,
          openedBy: parsed.openedBy,
          assignedMechanic: parsed.assignedMechanic || null,
        },
      });

      const updatedBacklog = await tx.backlog.update({
        where: { id: backlog.id },
        data: {
          status: "CONVERTED",
          workOrderId: wo.id,
        },
      });

      return { wo, backlog: updatedBacklog };
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
