import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createMrSchema = z.object({
  workOrderId: z.string().trim().min(1, "Work Order wajib dipilih"),
  requestedBy: z.string().trim().min(2, "Nama pemohon wajib diisi"),
  notes: z.string().trim().optional().nullable(),
  items: z
    .array(
      z.object({
        partId: z.string().trim().min(1),
        qtyRequested: z.coerce.number().int().min(1, "Jumlah minimal 1"),
        notes: z.string().trim().optional().nullable(),
      })
    )
    .min(1, "Minimal 1 spare part harus diminta"),
});

export async function GET() {
  try {
    const requests = await prisma.materialRequest.findMany({
      include: {
        workOrder: {
          select: {
            id: true,
            woNumber: true,
            title: true,
            status: true,
            isEmergency: true,
            unit: { select: { code: true, name: true } },
          },
        },
        items: {
          include: {
            part: {
              select: {
                id: true,
                partNumber: true,
                name: true,
                uom: true,
                binLocation: { select: { code: true } },
                stock: { select: { qtyOnHand: true, qtyReserved: true } },
              },
            },
          },
        },
      },
      orderBy: [{ isUrgent: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ data: requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createMrSchema.parse(body);

    const created = await prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUniqueOrThrow({
        where: { id: parsed.workOrderId },
      });

      if (wo.status === "CLOSED") {
        throw new Error("Work Order sudah ditutup. Tidak dapat membuat Material Request.");
      }

      let hasIndent = false;
      const itemPayloads: Array<{
        partId: string;
        qtyRequested: number;
        qtyReserved: number;
        qtyIndent: number;
        notes: string | null;
      }> = [];

      for (const item of parsed.items) {
        const stock = await tx.inventoryStock.upsert({
          where: { partId: item.partId },
          update: {},
          create: { partId: item.partId, qtyOnHand: 0, qtyReserved: 0 },
        });

        const available = Math.max(0, stock.qtyOnHand - stock.qtyReserved);
        const qtyReserved = Math.min(available, item.qtyRequested);
        const qtyIndent = Math.max(0, item.qtyRequested - qtyReserved);

        if (qtyReserved > 0) {
          await tx.inventoryStock.update({
            where: { partId: item.partId },
            data: { qtyReserved: { increment: qtyReserved } },
          });
        }

        if (qtyIndent > 0) {
          hasIndent = true;
        }

        itemPayloads.push({
          partId: item.partId,
          qtyRequested: item.qtyRequested,
          qtyReserved,
          qtyIndent,
          notes: item.notes || null,
        });
      }

      const mr = await tx.materialRequest.create({
        data: {
          mrNumber: generateDocNumber("MR"),
          workOrderId: wo.id,
          requestedBy: parsed.requestedBy,
          isUrgent: wo.isEmergency,
          status: hasIndent ? "INDENT" : "OPEN",
          notes: parsed.notes || null,
          items: {
            create: itemPayloads,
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

      if (hasIndent && wo.status === "OPEN") {
        await tx.workOrder.update({
          where: { id: wo.id },
          data: { status: "WAITING_PART" },
        });
      }

      return mr;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
