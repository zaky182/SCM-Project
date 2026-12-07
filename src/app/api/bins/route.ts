import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createBinSchema = z.object({
  code: z.string().trim().min(2, "Kode bin wajib diisi"),
  zone: z.string().trim().min(1, "Zona wajib diisi"),
  rack: z.string().trim().min(1, "Rak wajib diisi"),
  shelf: z.string().trim().min(1, "Shelf wajib diisi"),
  description: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const bins = await prisma.binLocation.findMany({
      include: { _count: { select: { parts: true } } },
      orderBy: { code: "asc" },
    });
    return NextResponse.json({ data: bins });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createBinSchema.parse(body);

    const created = await prisma.binLocation.create({
      data: {
        code: parsed.code.toUpperCase(),
        zone: parsed.zone.toUpperCase(),
        rack: parsed.rack,
        shelf: parsed.shelf,
        description: parsed.description || null,
      },
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
