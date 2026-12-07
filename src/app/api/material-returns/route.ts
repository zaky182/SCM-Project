import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createReturnSchema = z.object({
  workOrderId: z.string().trim().min(1, "Work Order asal wajib dipilih"),
  partId: z.string().trim().min(1, "Spare part wajib dipilih"),
  qtyReturned: z.coerce.number().int().min(1, "Jumlah retur minimal 1"),
  reason: z.string().trim().min(3, "Alasan retur wajib diisi"),
  returnedBy: z.string().trim().min(2, "Nama pengembali wajib diisi"),
  receivedBy: z.string().trim().min(2, "Nama penerima gudang wajib diisi"),
});

export async function GET() {
  try {
    const returns = await prisma.materialReturn.findMany({
      include: {
        workOrder: {
          select: { woNumber: true, unit: { select: { code: true } } },
        },
        part: { select: { partNumber: true, name: true, uom: true } },
      },
      orderBy: { returnedAt: "desc" },
      take: 30,
    });
    return NextResponse.json({ data: returns });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createReturnSchema.parse(body);

    const created = await prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUniqueOrThrow({
        where: { id: parsed.workOrderId },
      });

      const returnNumber = generateDocNumber("RT");

      const ret = await tx.materialReturn.create({
        data: {
          returnNumber,
          workOrderId: wo.id,
          partId: parsed.partId,
          qtyReturned: parsed.qtyReturned,
          reason: parsed.reason,
          returnedBy: parsed.returnedBy,
          receivedBy: parsed.receivedBy,
        },
        include: {
          part: { select: { partNumber: true, name: true, uom: true } },
          workOrder: { select: { woNumber: true } },
        },
      });

      const updatedStock = await tx.inventoryStock.upsert({
        where: { partId: parsed.partId },
        update: {
          qtyOnHand: { increment: parsed.qtyReturned },
        },
        create: {
          partId: parsed.partId,
          qtyOnHand: parsed.qtyReturned,
          qtyReserved: 0,
        },
      });

      await tx.stockLedger.create({
        data: {
          partId: parsed.partId,
          movementType: "RETURN",
          qtyDelta: parsed.qtyReturned,
          balanceAfter: updatedStock.qtyOnHand,
          refType: "MATERIAL_RETURN",
          refNumber: returnNumber,
          workOrderId: wo.id,
          actorName: parsed.receivedBy,
          notes: `Retur dari ${wo.woNumber} (${parsed.reason})`,
        },
      });

      return ret;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
