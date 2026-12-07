import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

const adjustStockSchema = z.object({
  mode: z.enum(["SET_PHYSICAL", "ADD", "SUBTRACT"]).default("SET_PHYSICAL"),
  quantity: z.coerce.number().int().min(0, "Jumlah tidak boleh negatif"),
  actorName: z.string().trim().min(2, "Nama petugas wajib diisi"),
  reason: z.string().trim().min(3, "Alasan penyesuaian stok wajib diisi"),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = adjustStockSchema.parse(body);

    const result = await prisma.$transaction(async (tx) => {
      const part = await tx.part.findUniqueOrThrow({ where: { id } });

      const currentStock = await tx.inventoryStock.upsert({
        where: { partId: id },
        update: {},
        create: { partId: id, qtyOnHand: 0, qtyReserved: 0 },
      });

      let newQtyOnHand = currentStock.qtyOnHand;
      if (parsed.mode === "SET_PHYSICAL") {
        newQtyOnHand = parsed.quantity;
      } else if (parsed.mode === "ADD") {
        if (parsed.quantity <= 0) throw new Error("Jumlah penambahan harus lebih dari 0.");
        newQtyOnHand = currentStock.qtyOnHand + parsed.quantity;
      } else if (parsed.mode === "SUBTRACT") {
        if (parsed.quantity <= 0) throw new Error("Jumlah pengurangan harus lebih dari 0.");
        newQtyOnHand = currentStock.qtyOnHand - parsed.quantity;
      }

      if (newQtyOnHand < 0) {
        throw new Error("Stok fisik tidak boleh kurang dari 0.");
      }

      if (newQtyOnHand < currentStock.qtyReserved) {
        throw new Error(
          `Stok fisik (${newQtyOnHand}) tidak boleh lebih kecil dari jumlah yang sedang di-reserve untuk WO aktif (${currentStock.qtyReserved}).`
        );
      }

      const qtyDelta = newQtyOnHand - currentStock.qtyOnHand;
      if (qtyDelta === 0) {
        throw new Error("Jumlah stok baru sama dengan stok saat ini. Tidak ada perubahan.");
      }

      const updatedStock = await tx.inventoryStock.update({
        where: { partId: id },
        data: { qtyOnHand: newQtyOnHand },
      });

      const refNumber = generateDocNumber("ADJ");

      const ledger = await tx.stockLedger.create({
        data: {
          partId: part.id,
          movementType: "ADJUSTMENT",
          qtyDelta,
          balanceAfter: updatedStock.qtyOnHand,
          refType: "STOCK_ADJUSTMENT",
          refNumber,
          actorName: parsed.actorName,
          notes: parsed.reason,
        },
      });

      return { stock: updatedStock, ledger };
    });

    return NextResponse.json({ data: result }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
