import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const partId = request.nextUrl.searchParams.get("partId");
    const query = request.nextUrl.searchParams.get("q")?.trim();

    const entries = await prisma.stockLedger.findMany({
      where: {
        ...(partId ? { partId } : {}),
        ...(query
          ? {
              OR: [
                { refNumber: { contains: query, mode: "insensitive" } },
                { part: { partNumber: { contains: query, mode: "insensitive" } } },
                { part: { name: { contains: query, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: {
        part: { select: { partNumber: true, name: true, uom: true } },
        workOrder: { select: { woNumber: true, unit: { select: { code: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ data: entries });
  } catch (error) {
    return handleApiError(error);
  }
}
