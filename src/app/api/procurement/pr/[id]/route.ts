import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

const prActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("APPROVE"),
    approvedBy: z.string().trim().min(2),
  }),
  z.object({
    action: z.literal("REJECT"),
  }),
  z.object({
    action: z.literal("ADD_QUOTE"),
    vendorId: z.string().trim().min(1),
    quotedPrice: z.string().trim().optional().nullable(),
    leadTimeDays: z.coerce.number().int().min(1).default(7),
    warrantyNotes: z.string().trim().optional().nullable(),
  }),
  z.object({
    action: z.literal("SELECT_QUOTE"),
    quoteId: z.string().trim().min(1),
  }),
]);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = prActionSchema.parse(body);

    const updated = await prisma.$transaction(async (tx) => {
      const pr = await tx.purchaseRequisition.findUniqueOrThrow({ where: { id } });

      if (parsed.action === "APPROVE") {
        return tx.purchaseRequisition.update({
          where: { id: pr.id },
          data: {
            status: "APPROVED",
            approvedBy: parsed.approvedBy,
            approvedAt: new Date(),
          },
        });
      }

      if (parsed.action === "REJECT") {
        return tx.purchaseRequisition.update({
          where: { id: pr.id },
          data: { status: "REJECTED" },
        });
      }

      if (parsed.action === "ADD_QUOTE") {
        await tx.rfqQuote.create({
          data: {
            prId: pr.id,
            vendorId: parsed.vendorId,
            quotedPrice: parsed.quotedPrice || null,
            leadTimeDays: parsed.leadTimeDays,
            warrantyNotes: parsed.warrantyNotes || null,
          },
        });
        return tx.purchaseRequisition.update({
          where: { id: pr.id },
          data: { status: "RFQ_OPEN" },
        });
      }

      // SELECT_QUOTE
      await tx.rfqQuote.updateMany({
        where: { prId: pr.id },
        data: { isSelected: false },
      });
      await tx.rfqQuote.update({
        where: { id: parsed.quoteId },
        data: { isSelected: true },
      });
      return tx.purchaseRequisition.findUniqueOrThrow({ where: { id: pr.id } });
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
