import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const daysParam = Number(request.nextUrl.searchParams.get("days") ?? "30");
    const days = [7, 30, 90, 365].includes(daysParam) ? daysParam : 30;

    const now = new Date();
    const since = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const windowHours = days * 24;

    const [units, workOrders, mrItems, posWithGr, partsWithLedger, pendingCoreCount] =
      await Promise.all([
        prisma.unit.findMany({ orderBy: { code: "asc" } }),
        prisma.workOrder.findMany({
          where: { openedAt: { gte: since } },
          include: { unit: { select: { id: true, code: true, name: true, model: true } } },
        }),
        prisma.materialRequestItem.findMany({
          where: { mr: { createdAt: { gte: since } } },
        }),
        prisma.purchaseOrder.findMany({
          where: { createdAt: { gte: since } },
          include: {
            vendor: { select: { id: true, code: true, name: true } },
            goodsReceipts: { orderBy: { receivedAt: "asc" }, take: 1 },
          },
        }),
        prisma.part.findMany({
          include: {
            stock: true,
            binLocation: { select: { code: true } },
            ledgerEntries: {
              where: { movementType: "GI" },
              orderBy: { createdAt: "desc" },
              take: 1,
            },
          },
          orderBy: { partNumber: "asc" },
        }),
        prisma.coreReturn.count({ where: { status: "PENDING" } }),
      ]);

    // --- 1. PLANT KPI PER UNIT ---
    const unitStats = units.map((u) => {
      const unitWos = workOrders.filter((w) => w.unitId === u.id);
      const breakdownWos = unitWos.filter(
        (w) => w.type === "CORRECTIVE" || w.type === "EMERGENCY"
      );
      const pmWos = unitWos.filter((w) => w.type === "PM" || w.type === "OVERHAUL");

      const calcHours = (list: typeof unitWos) =>
        list.reduce((acc, w) => {
          const end = w.closedAt ?? w.completedAt ?? now;
          const hrs = Math.max(0, (end.getTime() - w.openedAt.getTime()) / (1000 * 60 * 60));
          return acc + hrs;
        }, 0);

      const breakdownHours = Math.min(windowHours, Number(calcHours(breakdownWos).toFixed(1)));
      const pmHours = Math.min(windowHours, Number(calcHours(pmWos).toFixed(1)));
      const totalDowntimeHours = Math.min(windowHours, Number((breakdownHours + pmHours).toFixed(1)));
      const availableHours = Math.max(0, Number((windowHours - totalDowntimeHours).toFixed(1)));

      const pa = Number(((availableHours / windowHours) * 100).toFixed(1));
      const maDenom = availableHours + breakdownHours;
      const ma = maDenom > 0 ? Number(((availableHours / maDenom) * 100).toFixed(1)) : 100;

      const waitingPartCount = unitWos.filter((w) => w.status === "WAITING_PART").length;

      return {
        unitId: u.id,
        code: u.code,
        name: u.name,
        model: u.model,
        status: u.status,
        breakdownCount: breakdownWos.length,
        pmCount: pmWos.length,
        waitingPartCount,
        breakdownHours,
        pmHours,
        totalDowntimeHours,
        pa,
        ma,
      };
    });

    const totalBreakdownWos = workOrders.filter(
      (w) => w.type === "CORRECTIVE" || w.type === "EMERGENCY"
    );
    const totalBreakdownHours = unitStats.reduce((a, b) => a + b.breakdownHours, 0);
    const totalAvailableHours = unitStats.reduce(
      (a, b) => a + Math.max(0, windowHours - b.totalDowntimeHours),
      0
    );

    const avgPa =
      unitStats.length > 0
        ? Number((unitStats.reduce((a, b) => a + b.pa, 0) / unitStats.length).toFixed(1))
        : null;
    const avgMa =
      unitStats.length > 0
        ? Number((unitStats.reduce((a, b) => a + b.ma, 0) / unitStats.length).toFixed(1))
        : null;
    const mttrHours =
      totalBreakdownWos.length > 0
        ? Number((totalBreakdownHours / totalBreakdownWos.length).toFixed(1))
        : null;
    const mtbfHours =
      totalBreakdownWos.length > 0
        ? Number((totalAvailableHours / totalBreakdownWos.length).toFixed(1))
        : null;

    // --- 2. SCM KPI ---
    const totalMrItems = mrItems.length;
    const fulfilledWithoutIndent = mrItems.filter((i) => i.qtyIndent === 0).length;
    const fillRatePct =
      totalMrItems > 0 ? Number(((fulfilledWithoutIndent / totalMrItems) * 100).toFixed(1)) : null;

    // Lead time PO -> GR per vendor
    const vendorLeadMap = new Map<
      string,
      { vendorName: string; poCount: number; deliveredCount: number; totalLeadDays: number }
    >();
    let totalDeliveredPos = 0;
    let totalLeadDaysAll = 0;

    for (const po of posWithGr) {
      const entry = vendorLeadMap.get(po.vendorId) ?? {
        vendorName: po.vendor.name,
        poCount: 0,
        deliveredCount: 0,
        totalLeadDays: 0,
      };
      entry.poCount += 1;
      if (po.goodsReceipts.length > 0) {
        const grDate = po.goodsReceipts[0].receivedAt;
        const leadDays = Math.max(
          0,
          (grDate.getTime() - po.createdAt.getTime()) / (1000 * 60 * 60 * 24)
        );
        entry.deliveredCount += 1;
        entry.totalLeadDays += leadDays;
        totalDeliveredPos += 1;
        totalLeadDaysAll += leadDays;
      }
      vendorLeadMap.set(po.vendorId, entry);
    }

    const avgLeadTimeDays =
      totalDeliveredPos > 0 ? Number((totalLeadDaysAll / totalDeliveredPos).toFixed(1)) : null;

    const vendorPerformance = Array.from(vendorLeadMap.values())
      .map((v) => ({
        vendorName: v.vendorName,
        poCount: v.poCount,
        deliveredCount: v.deliveredCount,
        avgLeadTimeDays:
          v.deliveredCount > 0 ? Number((v.totalLeadDays / v.deliveredCount).toFixed(1)) : null,
      }))
      .sort((a, b) => b.poCount - a.poCount);

    // Stock Aging / Dead Stock
    const stockAging = partsWithLedger
      .filter((p) => (p.stock?.qtyOnHand ?? 0) > 0)
      .map((p) => {
        const lastGi = p.ledgerEntries[0]?.createdAt ?? null;
        const refDate = lastGi ?? p.createdAt;
        const daysIdle = Math.floor((now.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24));
        const agingBucket =
          daysIdle >= 180 ? "DEAD_STOCK" : daysIdle >= 90 ? "SLOW_AGING" : "ACTIVE";
        return {
          id: p.id,
          partNumber: p.partNumber,
          name: p.name,
          uom: p.uom,
          binCode: p.binLocation?.code ?? "-",
          qtyOnHand: p.stock?.qtyOnHand ?? 0,
          lastGiAt: lastGi ? lastGi.toISOString() : null,
          daysIdle,
          agingBucket,
        };
      })
      .sort((a, b) => b.daysIdle - a.daysIdle);

    const deadStockCount = stockAging.filter((s) => s.agingBucket === "DEAD_STOCK").length;
    const slowAgingCount = stockAging.filter((s) => s.agingBucket === "SLOW_AGING").length;

    return NextResponse.json({
      periodDays: days,
      plant: {
        unitCount: units.length,
        avgPa,
        avgMa,
        mttrHours,
        mtbfHours,
        totalBreakdownCount: totalBreakdownWos.length,
        unitPareto: [...unitStats].sort((a, b) => b.totalDowntimeHours - a.totalDowntimeHours),
      },
      scm: {
        totalMrItems,
        fillRatePct,
        avgLeadTimeDays,
        totalPos: posWithGr.length,
        deliveredPos: totalDeliveredPos,
        deadStockCount,
        slowAgingCount,
        pendingCoreCount,
        vendorPerformance,
        stockAging: stockAging.slice(0, 20),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
