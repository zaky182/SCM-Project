import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createGiSchema = z.object({
  workOrderId: z.string().trim().min(1, "Nomor WO wajib dipilih untuk pengeluaran part"),
  mrId: z.string().trim().optional().nullable(),
  issuedBy: z.string().trim().min(2, "Nama petugas gudang wajib diisi"),
  receivedBy: z.string().trim().min(2, "Nama mekanik/penerima wajib diisi"),
  notes: z.string().trim().optional().nullable(),
  items: z
    .array(
      z.object({
        partId: z.string().trim().min(1),
        mrItemId: z.string().trim().optional().nullable(),
        qtyIssued: z.coerce.number().int().min(1, "Jumlah keluar minimal 1"),
      })
    )
    .min(1, "Minimal 1 spare part dikeluarkan"),
});

export async function GET() {
  try {
    const issues = await prisma.goodsIssue.findMany({
      include: {
        workOrder: {
          select: {
            woNumber: true,
            title: true,
            unit: { select: { code: true } },
          },
        },
        mr: { select: { mrNumber: true } },
        items: {
          include: {
            part: { select: { partNumber: true, name: true, uom: true } },
          },
        },
      },
      orderBy: { issuedAt: "desc" },
      take: 30,
    });
    return NextResponse.json({ data: issues });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createGiSchema.parse(body);

    const created = await prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUniqueOrThrow({
        where: { id: parsed.workOrderId },
      });

      if (wo.status === "CLOSED") {
        throw new Error("Work Order sudah ditutup. Pengeluaran part ditolak.");
      }

      const giNumber = generateDocNumber("GI");

      // Validasi stok terlebih dahulu sebelum mutasi
      for (const item of parsed.items) {
        const stock = await tx.inventoryStock.findUnique({
          where: { partId: item.partId },
          include: { part: { select: { partNumber: true, name: true } } },
        });

        if (!stock || stock.qtyOnHand < item.qtyIssued) {
          throw new Error(
            `Stok fisik tidak mencukupi untuk part ${
              stock?.part.partNumber ?? item.partId
            } (tersedia: ${stock?.qtyOnHand ?? 0}, diminta: ${item.qtyIssued}).`
          );
        }
      }

      const gi = await tx.goodsIssue.create({
        data: {
          giNumber,
          workOrderId: wo.id,
          mrId: parsed.mrId || null,
          issuedBy: parsed.issuedBy,
          receivedBy: parsed.receivedBy,
          notes: parsed.notes || null,
          items: {
            create: parsed.items.map((item) => ({
              partId: item.partId,
              mrItemId: item.mrItemId || null,
              qtyIssued: item.qtyIssued,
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
        let releaseReserved = 0;

        if (item.mrItemId) {
          const mrItem = await tx.materialRequestItem.findUnique({
            where: { id: item.mrItemId },
          });
          if (mrItem) {
            releaseReserved = Math.min(mrItem.qtyReserved, item.qtyIssued);
            const newIssued = mrItem.qtyIssued + item.qtyIssued;
            const remainingIndent = Math.max(0, mrItem.qtyRequested - newIssued - (mrItem.qtyReserved - releaseReserved));

            await tx.materialRequestItem.update({
              where: { id: mrItem.id },
              data: {
                qtyIssued: newIssued,
                qtyReserved: Math.max(0, mrItem.qtyReserved - releaseReserved),
                qtyIndent: remainingIndent,
              },
            });
          }
        }

        const updatedStock = await tx.inventoryStock.update({
          where: { partId: item.partId },
          data: {
            qtyOnHand: { decrement: item.qtyIssued },
            ...(releaseReserved > 0 ? { qtyReserved: { decrement: releaseReserved } } : {}),
          },
        });

        await tx.stockLedger.create({
          data: {
            partId: item.partId,
            movementType: "GI",
            qtyDelta: -item.qtyIssued,
            balanceAfter: updatedStock.qtyOnHand,
            refType: "GOODS_ISSUE",
            refNumber: giNumber,
            workOrderId: wo.id,
            actorName: parsed.issuedBy,
            notes: `Dikeluarkan untuk ${wo.woNumber} (Diterima: ${parsed.receivedBy})`,
          },
        });

        // Jika part wajib Core Return, buat kewajiban serah terima barang bekas otomatis
        const partInfo = await tx.part.findUnique({
          where: { id: item.partId },
          select: { requiresCoreReturn: true },
        });
        if (partInfo?.requiresCoreReturn) {
          await tx.coreReturn.create({
            data: {
              docNumber: generateDocNumber("CR"),
              workOrderId: wo.id,
              partId: item.partId,
              qtyRequired: item.qtyIssued,
              status: "PENDING",
              conditionNotes: `Otomatis dari ${giNumber}`,
            },
          });
        }
      }

      // Perbarui status MR jika terhubung
      if (parsed.mrId) {
        const mrItems = await tx.materialRequestItem.findMany({
          where: { mrId: parsed.mrId },
        });
        const allFulfilled = mrItems.every((i) => i.qtyIssued >= i.qtyRequested);
        const anyIssued = mrItems.some((i) => i.qtyIssued > 0);
        await tx.materialRequest.update({
          where: { id: parsed.mrId },
          data: {
            status: allFulfilled ? "ISSUED" : anyIssued ? "PARTIALLY_ISSUED" : "OPEN",
          },
        });
      }

      // Perbarui status WO ke IN_PROGRESS bila sebelumnya OPEN / WAITING_PART
      if (wo.status === "OPEN" || wo.status === "WAITING_PART") {
        await tx.workOrder.update({
          where: { id: wo.id },
          data: {
            status: "IN_PROGRESS",
            startedAt: wo.startedAt ?? new Date(),
          },
        });
      }

      return gi;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
