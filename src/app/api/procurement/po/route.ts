import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { getWebhookConfig, sendN8nNotification } from "@/lib/notify";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createPoSchema = z.object({
  prId: z.string().trim().optional().nullable(),
  vendorId: z.string().trim().min(1, "Vendor wajib dipilih"),
  etaDate: z.string().trim().optional().nullable(),
  createdBy: z.string().trim().min(2, "Nama petugas purchasing wajib diisi"),
  notes: z.string().trim().optional().nullable(),
  items: z
    .array(
      z.object({
        partId: z.string().trim().min(1),
        qtyOrdered: z.coerce.number().int().min(1),
        priceNote: z.string().trim().optional().nullable(),
      })
    )
    .optional(),
});

export async function GET() {
  try {
    const pos = await prisma.purchaseOrder.findMany({
      include: {
        vendor: { select: { id: true, code: true, name: true } },
        pr: {
          select: {
            prNumber: true,
            workOrder: { select: { woNumber: true, unit: { select: { code: true } } } },
          },
        },
        items: {
          include: {
            part: { select: { id: true, partNumber: true, name: true, uom: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ data: pos });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createPoSchema.parse(body);

    const created = await prisma.$transaction(async (tx) => {
      let poItems = parsed.items ?? [];

      if (parsed.prId && poItems.length === 0) {
        const pr = await tx.purchaseRequisition.findUniqueOrThrow({
          where: { id: parsed.prId },
          include: { items: true },
        });
        poItems = pr.items.map((it) => ({
          partId: it.partId,
          qtyOrdered: it.qtyRequested,
          priceNote: null,
        }));
      }

      if (poItems.length === 0) {
        throw new Error("Minimal 1 item spare part harus ada pada PO.");
      }

      const po = await tx.purchaseOrder.create({
        data: {
          poNumber: generateDocNumber("PO"),
          prId: parsed.prId || null,
          vendorId: parsed.vendorId,
          status: "ISSUED",
          etaDate: parsed.etaDate ? new Date(parsed.etaDate) : null,
          createdBy: parsed.createdBy,
          notes: parsed.notes || null,
          items: {
            create: poItems.map((it) => ({
              partId: it.partId,
              qtyOrdered: it.qtyOrdered,
              priceNote: it.priceNote || null,
            })),
          },
        },
        include: {
          vendor: { select: { name: true, contactPerson: true, phone: true, email: true } },
          items: { include: { part: { select: { partNumber: true, name: true, uom: true } } } },
        },
      });

      if (parsed.prId) {
        await tx.purchaseRequisition.update({
          where: { id: parsed.prId },
          data: { status: "ORDERED" },
        });
      }

      return po;
    });

    const cfg = await getWebhookConfig();
    if (cfg.webhookUrl) {
      const poUrl = `${cfg.appBaseUrl}/print/po/${created.id}`;
      const etaText = created.etaDate
        ? new Date(created.etaDate).toLocaleDateString("id-ID")
        : "-";
      const itemLines = created.items
        .map((it) => `- ${it.part.partNumber} (${it.part.name}): ${it.qtyOrdered} ${it.part.uom}`)
        .join("\n");

      await sendN8nNotification({
        event: "PO_ISSUED",
        recipient: {
          name: created.vendor.name,
          contactPerson: created.vendor.contactPerson,
          phone: created.vendor.phone,
          email: created.vendor.email,
        },
        subject: `[PO] Purchase Order ${created.poNumber} - ${cfg.companyName}`,
        whatsappText: `*PURCHASE ORDER DITERBITKAN*\n${cfg.companyName}\n\nYth. ${created.vendor.name},\nPO resmi *${created.poNumber}* telah diterbitkan:\n\n${itemLines}\n\nTarget ETA: ${etaText}\nUnduh / Cetak PO di Vendor Portal:\n${poUrl}`,
        data: {
          poId: created.id,
          poNumber: created.poNumber,
          etaDate: created.etaDate,
          poUrl,
        },
      });
    }

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
