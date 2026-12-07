import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

const updateWorkOrderSchema = z.object({
  status: z
    .enum(["DRAFT", "OPEN", "WAITING_PART", "IN_PROGRESS", "COMPLETED", "CLOSED"])
    .optional(),
  approveEmergencyBy: z.string().trim().min(2).optional(),
  assignedMechanic: z.string().trim().optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateWorkOrderSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.workOrder.findUniqueOrThrow({
        where: { id },
        include: {
          materialRequests: { include: { items: true } },
        },
      });

      const now = new Date();
      const data: Record<string, unknown> = {};

      if (parsed.assignedMechanic !== undefined) {
        data.assignedMechanic = parsed.assignedMechanic || null;
      }

      if (parsed.approveEmergencyBy) {
        data.postApprovalStatus = "APPROVED";
        data.postApprovedBy = parsed.approveEmergencyBy;
        data.postApprovedAt = now;
      }

      if (parsed.status) {
        data.status = parsed.status;
        if (parsed.status === "IN_PROGRESS" && !existing.startedAt) {
          data.startedAt = now;
        }
        if (parsed.status === "COMPLETED" && !existing.completedAt) {
          data.completedAt = now;
        }
        if (parsed.status === "CLOSED") {
          if (existing.isEmergency && existing.postApprovalStatus === "PENDING" && !parsed.approveEmergencyBy) {
            throw new Error(
              "Emergency WO memerlukan post-approval dari Plant Supervisor/Manager sebelum ditutup."
            );
          }

          const pendingCoreCount = await tx.coreReturn.count({
            where: { workOrderId: existing.id, status: "PENDING" },
          });
          if (pendingCoreCount > 0) {
            throw new Error(
              `Masih ada ${pendingCoreCount} kewajiban Core/Scrap Return yang belum diserahkan ke Gudang SCM.`
            );
          }

          data.closedAt = now;

          // Lepaskan sisa reservasi stok yang belum terpakai saat WO ditutup
          for (const mr of existing.materialRequests) {
            for (const item of mr.items) {
              if (item.qtyReserved > 0) {
                await tx.inventoryStock.update({
                  where: { partId: item.partId },
                  data: { qtyReserved: { decrement: item.qtyReserved } },
                });
                await tx.materialRequestItem.update({
                  where: { id: item.id },
                  data: { qtyReserved: 0 },
                });
              }
            }
          }
        }
      }

      const wo = await tx.workOrder.update({
        where: { id },
        data,
        include: {
          unit: { select: { id: true, code: true, name: true } },
        },
      });

      if (parsed.status === "CLOSED" && wo.unitId) {
        const otherActiveCount = await tx.workOrder.count({
          where: {
            unitId: wo.unitId,
            id: { not: wo.id },
            status: { in: ["OPEN", "WAITING_PART", "IN_PROGRESS", "COMPLETED"] },
          },
        });
        if (otherActiveCount === 0) {
          await tx.unit.update({
            where: { id: wo.unitId },
            data: { status: "READY" },
          });
        }
      }

      return wo;
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
