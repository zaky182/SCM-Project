import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

function csvEscape(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((r) => r.map(csvEscape).join(",")),
  ];
  return "\uFEFF" + lines.join("\r\n");
}

export async function GET(request: NextRequest) {
  try {
    const type = request.nextUrl.searchParams.get("type") ?? "parts";
    const dateTag = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    let csv = "";
    let filename = `plantscm-${type}-${dateTag}.csv`;

    if (type === "units") {
      const units = await prisma.unit.findMany({ orderBy: { code: "asc" } });
      csv = toCsv(
        ["Kode Unit", "Nama", "Model", "Kategori", "Serial Number", "Status", "HM Saat Ini", "KM Saat Ini", "Next PM (HM)"],
        units.map((u) => [
          u.code,
          u.name,
          u.model,
          u.category,
          u.serialNumber ?? "",
          u.status,
          u.currentHm,
          u.currentKm,
          u.nextPmHm ?? "",
        ])
      );
    } else if (type === "work_orders") {
      const wos = await prisma.workOrder.findMany({
        include: { unit: { select: { code: true, model: true } } },
        orderBy: { openedAt: "desc" },
      });
      csv = toCsv(
        ["No. WO", "Unit", "Tipe", "Prioritas", "Status", "Emergency", "Post-Approval", "Judul", "Dibuat Oleh", "Tanggal Buka", "Tanggal Tutup"],
        wos.map((w) => [
          w.woNumber,
          w.unit?.code ?? "WORKSHOP",
          w.type,
          w.priority,
          w.status,
          w.isEmergency ? "YA" : "TIDAK",
          w.postApprovalStatus,
          w.title,
          w.openedBy,
          w.openedAt.toISOString(),
          w.closedAt ? w.closedAt.toISOString() : "",
        ])
      );
    } else if (type === "ledger") {
      const entries = await prisma.stockLedger.findMany({
        include: {
          part: { select: { partNumber: true, name: true, uom: true } },
          workOrder: { select: { woNumber: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 1000,
      });
      csv = toCsv(
        ["Waktu", "No. Dokumen", "Tipe Mutasi", "Part Number", "Nama Part", "Qty Delta", "Saldo Akhir", "UoM", "No. WO", "Petugas", "Catatan"],
        entries.map((e) => [
          e.createdAt.toISOString(),
          e.refNumber,
          e.movementType,
          e.part.partNumber,
          e.part.name,
          e.qtyDelta,
          e.balanceAfter,
          e.part.uom,
          e.workOrder?.woNumber ?? "",
          e.actorName,
          e.notes ?? "",
        ])
      );
    } else {
      filename = `plantscm-parts-${dateTag}.csv`;
      const parts = await prisma.part.findMany({
        include: { stock: true, binLocation: true },
        orderBy: { partNumber: "asc" },
      });
      csv = toCsv(
        ["Part Number", "Nama Part", "Kategori", "UoM", "Lokasi Bin", "On-Hand", "Reserved", "Available", "Min Stok", "Max Stok", "ROP", "Wajib Core Return"],
        parts.map((p) => {
          const onHand = p.stock?.qtyOnHand ?? 0;
          const reserved = p.stock?.qtyReserved ?? 0;
          return [
            p.partNumber,
            p.name,
            p.category,
            p.uom,
            p.binLocation?.code ?? "",
            onHand,
            reserved,
            onHand - reserved,
            p.minStock,
            p.maxStock,
            p.reorderPoint,
            p.requiresCoreReturn ? "YA" : "TIDAK",
          ];
        })
      );
    }

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
