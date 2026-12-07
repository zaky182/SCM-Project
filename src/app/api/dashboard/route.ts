import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [
      units,
      activeWorkOrders,
      pendingPostApproval,
      openMaterialRequests,
      partsWithStock,
      recentLedger,
    ] = await Promise.all([
      prisma.unit.findMany({
        orderBy: { code: "asc" },
      }),
      prisma.workOrder.findMany({
        where: {
          status: { in: ["OPEN", "WAITING_PART", "IN_PROGRESS"] },
        },
        include: {
          unit: { select: { code: true, name: true, model: true } },
          materialRequests: {
            include: {
              items: {
                include: { part: { select: { partNumber: true, name: true } } },
              },
            },
          },
        },
        orderBy: [{ isEmergency: "desc" }, { openedAt: "desc" }],
        take: 12,
      }),
      prisma.workOrder.findMany({
        where: {
          isEmergency: true,
          postApprovalStatus: "PENDING",
        },
        include: {
          unit: { select: { code: true, name: true } },
        },
        orderBy: { openedAt: "desc" },
      }),
      prisma.materialRequest.findMany({
        where: {
          status: { in: ["OPEN", "PARTIALLY_ISSUED", "INDENT"] },
        },
        include: {
          workOrder: {
            select: {
              woNumber: true,
              title: true,
              isEmergency: true,
              unit: { select: { code: true } },
            },
          },
          items: {
            include: {
              part: {
                select: {
                  partNumber: true,
                  name: true,
                  uom: true,
                  stock: { select: { qtyOnHand: true, qtyReserved: true } },
                },
              },
            },
          },
        },
        orderBy: [{ isUrgent: "desc" }, { createdAt: "asc" }],
        take: 10,
      }),
      prisma.part.findMany({
        include: {
          stock: true,
          binLocation: { select: { code: true } },
        },
        orderBy: { partNumber: "asc" },
      }),
      prisma.stockLedger.findMany({
        include: {
          part: { select: { partNumber: true, name: true, uom: true } },
          workOrder: { select: { woNumber: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

    const lowStockParts = partsWithStock
      .filter((p) => {
        const onHand = p.stock?.qtyOnHand ?? 0;
        const reserved = p.stock?.qtyReserved ?? 0;
        const available = onHand - reserved;
        return available <= p.reorderPoint;
      })
      .map((p) => ({
        id: p.id,
        partNumber: p.partNumber,
        name: p.name,
        uom: p.uom,
        binCode: p.binLocation?.code ?? "-",
        qtyOnHand: p.stock?.qtyOnHand ?? 0,
        qtyReserved: p.stock?.qtyReserved ?? 0,
        qtyAvailable: (p.stock?.qtyOnHand ?? 0) - (p.stock?.qtyReserved ?? 0),
        reorderPoint: p.reorderPoint,
        minStock: p.minStock,
      }));

    const pmDueUnits = units.filter(
      (u) => u.nextPmHm !== null && u.nextPmHm - u.currentHm <= 50
    );

    return NextResponse.json({
      summary: {
        totalUnits: units.length,
        readyUnits: units.filter((u) => u.status === "READY").length,
        breakdownUnits: units.filter((u) => u.status === "BREAKDOWN").length,
        maintenanceUnits: units.filter((u) => u.status === "MAINTENANCE").length,
        activeWoCount: activeWorkOrders.length,
        waitingPartWoCount: activeWorkOrders.filter((w) => w.status === "WAITING_PART").length,
        pendingPostApprovalCount: pendingPostApproval.length,
        openMrCount: openMaterialRequests.length,
        lowStockCount: lowStockParts.length,
        pmDueCount: pmDueUnits.length,
      },
      activeWorkOrders,
      pendingPostApproval,
      openMaterialRequests,
      lowStockParts,
      pmDueUnits,
      recentLedger,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
