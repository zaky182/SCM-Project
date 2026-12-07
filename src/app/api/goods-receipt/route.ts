import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createGrSchema = z.object({
  referenceNo: z.string().trim().optional().nullable(),
  supplierName: z.string().trim().min(2, "Nama supplier wajib diisi"),
  receivedBy: z.string().trim().min(2, "Nama penerima gudang wajib diisi"),
  notes: z.string().trim().optional().nullable(),
  items: z
    .array(
      z.object({
        partId: z.string().trim().min(1),
        qtyReceived: z.coerce.number().int().min(1, "Jumlah terima minimal 1"),
        conditionNotes: z.string().trim().optional().nullable(),
      })
    )
    .min(1, "Minimal 1 part diterima"),
});

export async function GET() {
  try {
    const receipts = await prisma.goodsReceipt.findMany({
      include: {
        items: {
          include: {
            part: { select: { partNumber: true, name: true, uom: true } },
          },
        },
      },
      orderBy: { receivedAt: "desc" },
      take: 30,
    });
    return NextResponse.json({ data: receipts });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createGrSchema.parse(body);

    const created = await prisma.$transaction(async (tx) => {
      const grNumber = generateDocNumber("GR");

      const gr = await tx.goodsReceipt.create({
        data: {
          grNumber,
          referenceNo: parsed.referenceNo || null,
          supplierName: parsed.supplierName,
          receivedBy: parsed.receivedBy,
          notes: parsed.notes || null,
          items: {
            create: parsed.items.map((item) => ({
              partId: item.partId,
              qtyReceived: item.qtyReceived,
              conditionNotes: item.conditionNotes || null,
            })),
          },
        },
        include: {
          items: {
            include: {
              part: { select: { partNumber: true, name: true, uom: true } },
            },
          },
        },
      });

      for (const item of parsed.items) {
        const updatedStock = await tx.inventoryStock.upsert({
          where: { partId: item.partId },
          update: {
            qtyOnHand: { increment: item.qtyReceived },
          },
          create: {
            partId: item.partId,
            qtyOnHand: item.qtyReceived,
            qtyReserved: 0,
          },
        });

        await tx.stockLedger.create({
          data: {
            partId: item.partId,
            movementType: "GR",
            qtyDelta: item.qtyReceived,
            balanceAfter: updatedStock.qtyOnHand,
            refType: "GOODS_RECEIPT",
            refNumber: grNumber,
            actorName: parsed.receivedBy,
            notes: `Penerimaan dari ${parsed.supplierName}${
              parsed.referenceNo ? ` (Ref: ${parsed.referenceNo})` : ""
            }`,
          },
        });
      }

      return gr;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
