import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireAuth(["VENDOR"]);
    if (auth.errorResponse) return auth.errorResponse;

    if (!auth.user.vendorId) {
      return NextResponse.json(
        { error: "Akun vendor Anda belum ditautkan ke perusahaan di Master Vendor." },
        { status: 400 }
      );
    }

    const invitations = await prisma.rfqInvitation.findMany({
      where: { vendorId: auth.user.vendorId },
      include: {
        pr: {
          select: {
            id: true,
            prNumber: true,
            status: true,
            createdAt: true,
            items: {
              select: {
                id: true,
                qtyRequested: true,
                notes: true,
                part: {
                  select: {
                    partNumber: true,
                    name: true,
                    uom: true,
                    compatibleModels: true,
                  },
                },
              },
            },
            // Hanya ambil penawaran milik vendor ini sendiri (Blind RFQ)
            rfqQuotes: {
              where: { vendorId: auth.user.vendorId },
              select: {
                id: true,
                quotedPrice: true,
                leadTimeDays: true,
                warrantyNotes: true,
                fileName: true,
                fileSize: true,
                isSelected: true,
                quotedAt: true,
                updatedAt: true,
              },
              take: 1,
            },
          },
        },
      },
      orderBy: { invitedAt: "desc" },
    });

    const data = invitations.map((inv) => ({
      invitationId: inv.id,
      prId: inv.pr.id,
      rfqNumber: inv.pr.prNumber.replace(/^PR-/, "RFQ-"),
      prNumber: inv.pr.prNumber,
      status: inv.pr.status,
      deadlineAt: inv.deadlineAt,
      invitedAt: inv.invitedAt,
      items: inv.pr.items,
      myQuote: inv.pr.rfqQuotes[0] ?? null,
      canSubmit: inv.pr.status === "RFQ_OPEN" || inv.pr.status === "APPROVED",
    }));

    return NextResponse.json({
      vendorName: auth.user.vendorName,
      data,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
