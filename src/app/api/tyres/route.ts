import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createTyreSchema = z.object({
  serialNumber: z.string().trim().min(2, "Serial Number ban wajib diisi"),
  brand: z.string().trim().min(2, "Merek ban wajib diisi"),
  size: z.string().trim().min(2, "Ukuran ban wajib diisi"),
  unitId: z.string().trim().optional().nullable(),
  position: z.string().trim().optional().nullable(),
  treadDepthMm: z.coerce.number().min(0).default(20),
  totalHm: z.coerce.number().min(0).default(0),
  status: z.enum(["MOUNTED", "SPARE", "RETREAD", "SCRAP"]).default("MOUNTED"),
});

export async function GET() {
  try {
    const tyres = await prisma.tyre.findMany({
      include: {
        unit: { select: { id: true, code: true, name: true, currentHm: true } },
      },
      orderBy: [{ status: "asc" }, { treadDepthMm: "asc" }],
    });
    return NextResponse.json({ data: tyres });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createTyreSchema.parse(body);

    let installedHm: number | null = null;
    if (parsed.unitId) {
      const unit = await prisma.unit.findUnique({ where: { id: parsed.unitId } });
      installedHm = unit?.currentHm ?? null;
    }

    const created = await prisma.tyre.create({
      data: {
        serialNumber: parsed.serialNumber.toUpperCase(),
        brand: parsed.brand,
        size: parsed.size,
        unitId: parsed.unitId || null,
        position: parsed.position ? parsed.position.toUpperCase() : null,
        treadDepthMm: parsed.treadDepthMm,
        installedHm,
        totalHm: parsed.totalHm,
        status: parsed.unitId ? "MOUNTED" : parsed.status,
      },
      include: { unit: { select: { code: true, name: true } } },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
