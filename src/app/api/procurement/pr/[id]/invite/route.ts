import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { getWebhookConfig, sendN8nNotification } from "@/lib/notify";
import { handleApiError } from "@/lib/api-error";

const inviteSchema = z.object({
  vendorIds: z.array(z.string().trim().min(1)).min(1, "Pilih minimal 1 vendor untuk diundang"),
  deadlineAt: z.string().trim().optional().nullable(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(["ADMIN", "SCM_MANAGER", "PURCHASING"]);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = inviteSchema.parse(body);

    const result = await prisma.$transaction(async (tx) => {
      const pr = await tx.purchaseRequisition.findUniqueOrThrow({ where: { id } });

      if (pr.status === "ORDERED" || pr.status === "REJECTED") {
        throw new Error("PR sudah diterbitkan PO atau ditolak; tidak dapat mengundang vendor lagi.");
      }

      const deadlineDate = parsed.deadlineAt ? new Date(parsed.deadlineAt) : null;

      for (const vendorId of parsed.vendorIds) {
        await tx.rfqInvitation.upsert({
          where: { prId_vendorId: { prId: pr.id, vendorId } },
          update: {
            deadlineAt: deadlineDate,
            invitedBy: auth.user.name,
          },
          create: {
            prId: pr.id,
            vendorId,
            deadlineAt: deadlineDate,
            invitedBy: auth.user.name,
          },
        });
      }

      return tx.purchaseRequisition.update({
        where: { id: pr.id },
        data: { status: "RFQ_OPEN" },
        include: {
          items: {
            include: { part: { select: { partNumber: true, name: true, uom: true } } },
          },
          invitations: {
            include: {
              vendor: {
                select: { id: true, code: true, name: true, contactPerson: true, phone: true, email: true },
              },
            },
          },
        },
      });
    });

    // Kirim notifikasi RFQ_INVITED ke n8n untuk setiap vendor yang diundang (non-blocking)
    const cfg = await getWebhookConfig();
    if (cfg.webhookUrl) {
      const rfqNumber = result.prNumber.replace(/^PR-/, "RFQ-");
      const itemLines = result.items
        .map((it) => `- ${it.part.partNumber} (${it.part.name}): ${it.qtyRequested} ${it.part.uom}`)
        .join("\n");
      const deadlineText = parsed.deadlineAt
        ? new Date(parsed.deadlineAt).toLocaleDateString("id-ID")
        : "Secepatnya";
      const portalUrl = `${cfg.appBaseUrl}/vendor-portal`;

      const invitedVendors = result.invitations.filter((inv) =>
        parsed.vendorIds.includes(inv.vendorId)
      );

      await Promise.allSettled(
        invitedVendors.map((inv) =>
          sendN8nNotification({
            event: "RFQ_INVITED",
            recipient: {
              name: inv.vendor.name,
              contactPerson: inv.vendor.contactPerson,
              phone: inv.vendor.phone,
              email: inv.vendor.email,
            },
            subject: `[RFQ] Permintaan Quotation ${rfqNumber} - ${cfg.companyName}`,
            whatsappText: `*PERMINTAAN QUOTATION (RFQ)*\n${cfg.companyName}\n\nYth. ${inv.vendor.name},\nAnda diundang untuk memberikan penawaran pada *${rfqNumber}*:\n\n${itemLines}\n\nBatas Penawaran: ${deadlineText}\nSilakan login & unggah file quotation di Vendor Portal:\n${portalUrl}`,
            data: {
              prId: result.id,
              prNumber: result.prNumber,
              rfqNumber,
              deadlineAt: parsed.deadlineAt || null,
              portalUrl,
              items: result.items.map((it) => ({
                partNumber: it.part.partNumber,
                name: it.part.name,
                qty: it.qtyRequested,
                uom: it.part.uom,
              })),
            },
          })
        )
      );
    }

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
