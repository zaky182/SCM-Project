import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { getWebhookConfig, sendN8nNotification } from "@/lib/notify";
import { handleApiError } from "@/lib/api-error";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXT = [".pdf", ".xlsx", ".xls", ".jpg", ".jpeg", ".png"];

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ prId: string }> }
) {
  try {
    const auth = await requireAuth(["VENDOR"]);
    if (auth.errorResponse) return auth.errorResponse;

    if (!auth.user.vendorId) {
      return NextResponse.json(
        { error: "Akun vendor Anda belum ditautkan ke perusahaan di Master Vendor." },
        { status: 400 }
      );
    }

    const { prId } = await context.params;

    const invitation = await prisma.rfqInvitation.findUnique({
      where: {
        prId_vendorId: { prId, vendorId: auth.user.vendorId },
      },
      include: { pr: true },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "Anda tidak diundang pada RFQ ini." },
        { status: 403 }
      );
    }

    if (invitation.pr.status === "ORDERED" || invitation.pr.status === "REJECTED") {
      return NextResponse.json(
        { error: "RFQ ini sudah ditutup (PO telah terbit atau dibatalkan). Revisi tidak lagi diizinkan." },
        { status: 400 }
      );
    }

    const formData = await request.formData();
    const quotedPrice = String(formData.get("quotedPrice") || "").trim();
    const leadTimeDays = Number(formData.get("leadTimeDays") || "7");
    const warrantyNotes = String(formData.get("warrantyNotes") || "").trim();
    const file = formData.get("file");

    if (!quotedPrice) {
      return NextResponse.json(
        { error: "Ringkasan harga / total penawaran wajib diisi." },
        { status: 400 }
      );
    }

    if (Number.isNaN(leadTimeDays) || leadTimeDays < 1) {
      return NextResponse.json(
        { error: "Lead time pengiriman minimal 1 hari." },
        { status: 400 }
      );
    }

    let fileName: string | undefined;
    let fileMimeType: string | undefined;
    let fileSize: number | undefined;
    let fileData: Uint8Array<ArrayBuffer> | undefined;

    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: "Ukuran file quotation maksimal 5 MB." },
          { status: 400 }
        );
      }
      const lowerName = file.name.toLowerCase();
      const validExt = ALLOWED_EXT.some((ext) => lowerName.endsWith(ext));
      if (!validExt) {
        return NextResponse.json(
          { error: "Format file harus PDF, Excel (.xlsx/.xls), atau Gambar (.jpg/.png)." },
          { status: 400 }
        );
      }
      const arrBuf = await file.arrayBuffer();
      fileName = file.name;
      fileMimeType = file.type || "application/octet-stream";
      fileSize = file.size;
      fileData = new Uint8Array(arrBuf);
    }

    const existingQuote = await prisma.rfqQuote.findFirst({
      where: { prId, vendorId: auth.user.vendorId },
    });

    const cfg = await getWebhookConfig();
    const rfqNumber = invitation.pr.prNumber.replace(/^PR-/, "RFQ-");
    const notifyQuote = (quoteId: string, isRevised: boolean, savedFileName?: string | null) =>
      sendN8nNotification({
        event: "QUOTE_SUBMITTED",
        recipient: {
          name: `Tim Purchasing ${cfg.companyName}`,
          phone: cfg.companyPhone,
          email: cfg.companyEmail,
        },
        subject: `[QUOTATION] ${auth.user.vendorName || "Vendor"} ${isRevised ? "merevisi" : "mengirim"} penawaran ${rfqNumber}`,
        whatsappText: `*QUOTATION MASUK (${isRevised ? "REVISI" : "BARU"})*\n${cfg.companyName}\n\nNo. RFQ: *${rfqNumber}*\nVendor: *${auth.user.vendorName || auth.user.name}*\nHarga: ${quotedPrice}\nLead Time: ${Math.trunc(leadTimeDays)} hari\nLampiran: ${savedFileName || "Tidak ada"}\n\nTinjau di Procurement:\n${cfg.appBaseUrl}/scm/procurement`,
        data: {
          quoteId,
          prId,
          rfqNumber,
          vendorName: auth.user.vendorName,
          quotedPrice,
          leadTimeDays: Math.trunc(leadTimeDays),
          fileName: savedFileName ?? null,
          revised: isRevised,
        },
      });

    if (existingQuote) {
      const updated = await prisma.rfqQuote.update({
        where: { id: existingQuote.id },
        data: {
          quotedPrice,
          leadTimeDays: Math.trunc(leadTimeDays),
          warrantyNotes: warrantyNotes || null,
          submittedBy: auth.user.name,
          ...(fileData
            ? {
                fileName,
                fileMimeType,
                fileSize,
                fileData,
              }
            : {}),
        },
        select: {
          id: true,
          quotedPrice: true,
          leadTimeDays: true,
          warrantyNotes: true,
          fileName: true,
          fileSize: true,
          updatedAt: true,
        },
      });
      await notifyQuote(updated.id, true, updated.fileName);
      return NextResponse.json({ data: updated, revised: true });
    }

    const created = await prisma.rfqQuote.create({
      data: {
        prId,
        vendorId: auth.user.vendorId,
        quotedPrice,
        leadTimeDays: Math.trunc(leadTimeDays),
        warrantyNotes: warrantyNotes || null,
        submittedBy: auth.user.name,
        ...(fileData
          ? {
              fileName,
              fileMimeType,
              fileSize,
              fileData,
            }
          : {}),
      },
      select: {
        id: true,
        quotedPrice: true,
        leadTimeDays: true,
        warrantyNotes: true,
        fileName: true,
        fileSize: true,
        quotedAt: true,
      },
    });

    await notifyQuote(created.id, false, created.fileName);
    return NextResponse.json({ data: created, revised: false }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
