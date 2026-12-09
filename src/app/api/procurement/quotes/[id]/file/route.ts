import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(["ADMIN", "SCM_MANAGER", "PURCHASING", "VENDOR"]);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const quote = await prisma.rfqQuote.findUniqueOrThrow({
      where: { id },
      select: {
        id: true,
        vendorId: true,
        fileName: true,
        fileMimeType: true,
        fileData: true,
      },
    });

    // Blind bidding guard: Vendor hanya boleh mengunduh file miliknya sendiri
    if (auth.user.role === "VENDOR" && quote.vendorId !== auth.user.vendorId) {
      return NextResponse.json(
        { error: "Anda tidak memiliki izin mengakses file quotation vendor lain." },
        { status: 403 }
      );
    }

    if (!quote.fileData || !quote.fileName) {
      return NextResponse.json(
        { error: "Penawaran ini tidak memiliki file lampiran." },
        { status: 404 }
      );
    }

    const safeFileName = quote.fileName.replaceAll('"', "");
    return new NextResponse(Buffer.from(quote.fileData), {
      status: 200,
      headers: {
        "Content-Type": quote.fileMimeType || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
