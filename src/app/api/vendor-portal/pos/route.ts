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
      return NextResponse.json({ data: [] });
    }

    const pos = await prisma.purchaseOrder.findMany({
      where: { vendorId: auth.user.vendorId },
      include: {
        items: {
          include: {
            part: { select: { partNumber: true, name: true, uom: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ vendorName: auth.user.vendorName, data: pos });
  } catch (error) {
    return handleApiError(error);
  }
}
