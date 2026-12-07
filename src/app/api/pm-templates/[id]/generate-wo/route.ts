import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

const generateSchema = z.object({
  unitId: z.string().trim().min(1, "Unit wajib dipilih"),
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
    const parsed = generateSchema.parse(body);

    const result = await prisma.$transaction(async (tx) => {
      const template = await tx.pmTemplate.findUniqueOrThrow({
        where: { id },
        include: { items: true },
      });

      const unit = await tx.unit.findUniqueOrThrow({
        where: { id: parsed.unitId },
      });

      const wo = await tx.workOrder.create({
        data: {
          woNumber: generateDocNumber("WO"),
          unitId: unit.id,
          type: "PM",
          priority: "NORMAL",
          status: "OPEN",
          title: `${template.name} (${template.intervalHm} HM)`,
          description: template.description || `Dibuat otomatis dari Template PM ${template.code}`,
          hmAtOpen: unit.currentHm,
          openedBy: parsed.openedBy,
          assignedMechanic: parsed.assignedMechanic || null,
        },
      });

      let mr = null;
      let hasIndent = false;

      if (template.items.length > 0) {
        const mrItems = [];
        for (const item of template.items) {
          const stock = await tx.inventoryStock.upsert({
            where: { partId: item.partId },
            update: {},
            create: { partId: item.partId, qtyOnHand: 0, qtyReserved: 0 },
          });

          const available = Math.max(0, stock.qtyOnHand - stock.qtyReserved);
          const qtyReserved = Math.min(available, item.qtyRequired);
          const qtyIndent = Math.max(0, item.qtyRequired - qtyReserved);

          if (qtyReserved > 0) {
            await tx.inventoryStock.update({
              where: { partId: item.partId },
              data: { qtyReserved: { increment: qtyReserved } },
            });
          }
          if (qtyIndent > 0) hasIndent = true;

          mrItems.push({
            partId: item.partId,
            qtyRequested: item.qtyRequired,
            qtyReserved,
            qtyIndent,
            notes: `Part Kit ${template.code}`,
          });
        }

        mr = await tx.materialRequest.create({
          data: {
            mrNumber: generateDocNumber("MR"),
            workOrderId: wo.id,
            requestedBy: parsed.openedBy,
            isUrgent: false,
            status: hasIndent ? "INDENT" : "OPEN",
            notes: `Part Kit otomatis dari ${template.code}`,
            items: { create: mrItems },
          },
        });

        if (hasIndent) {
          await tx.workOrder.update({
            where: { id: wo.id },
            data: { status: "WAITING_PART" },
          });
        }
      }

      // Perbarui status unit & target Next PM berikutnya
      await tx.unit.update({
        where: { id: unit.id },
        data: {
          status: "MAINTENANCE",
          nextPmHm: unit.currentHm + template.intervalHm,
        },
      });

      return { wo, mr, hasIndent };
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
