import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createPrSchema = z.object({
  sourceType: z.enum(["WO_INDENT", "ROP_REPLENISH", "MANUAL"]).default("MANUAL"),
  workOrderId: z.string().trim().optional().nullable(),
  requestedBy: z.string().trim().min(2, "Nama pemohon PR wajib diisi"),
  notes: z.string().trim().optional().nullable(),
  items: z
    .array(
      z.object({
        partId: z.string().trim().min(1),
        qtyRequested: z.coerce.number().int().min(1, "Qty minimal 1"),
        notes: z.string().trim().optional().nullable(),
      })
    )
    .min(1, "Minimal 1 item spare part pada PR"),
});

export async function GET() {
  try {
    const prs = await prisma.purchaseRequisition.findMany({
      include: {
        workOrder: { select: { woNumber: true, unit: { select: { code: true } } } },
        items: {
          include: {
            part: { select: { id: true, partNumber: true, name: true, uom: true } },
          },
        },
        invitations: {
          include: {
            vendor: { select: { id: true, code: true, name: true } },
          },
          orderBy: { invitedAt: "desc" },
        },
        rfqQuotes: {
          select: {
            id: true,
            quotedPrice: true,
            leadTimeDays: true,
            warrantyNotes: true,
            fileName: true,
            fileSize: true,
            submittedBy: true,
            isSelected: true,
            quotedAt: true,
            updatedAt: true,
            vendor: { select: { id: true, code: true, name: true } },
          },
          orderBy: { quotedAt: "desc" },
        },
        purchaseOrders: {
          select: { id: true, poNumber: true, status: true, etaDate: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ data: prs });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createPrSchema.parse(body);

    const created = await prisma.purchaseRequisition.create({
      data: {
        prNumber: generateDocNumber("PR"),
        sourceType: parsed.sourceType,
        workOrderId: parsed.workOrderId || null,
        requestedBy: parsed.requestedBy,
        status: "SUBMITTED",
        notes: parsed.notes || null,
        items: {
          create: parsed.items.map((it) => ({
            partId: it.partId,
            qtyRequested: it.qtyRequested,
            notes: it.notes || null,
          })),
        },
      },
      include: {
        items: {
          include: { part: { select: { partNumber: true, name: true, uom: true } } },
        },
      },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
