import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createComponentSchema = z.object({
  serialNumber: z.string().trim().min(2, "Serial Number komponen wajib diisi"),
  name: z.string().trim().min(2, "Nama komponen wajib diisi"),
  componentType: z.string().trim().min(2, "Tipe komponen wajib diisi"),
  unitId: z.string().trim().optional().nullable(),
  componentHm: z.coerce.number().min(0).default(0),
  overhaulIntervalHm: z.coerce.number().int().min(100).default(6000),
  status: z
    .enum(["INSTALLED", "IN_WORKSHOP", "REBUILDING", "SPARE_READY", "SCRAPPED"])
    .default("INSTALLED"),
  notes: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const components = await prisma.unitComponent.findMany({
      include: {
        unit: { select: { id: true, code: true, name: true, currentHm: true } },
      },
      orderBy: [{ status: "asc" }, { componentHm: "desc" }],
    });
    return NextResponse.json({ data: components });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createComponentSchema.parse(body);

    let installedAtHm: number | null = null;
    if (parsed.unitId) {
      const unit = await prisma.unit.findUnique({ where: { id: parsed.unitId } });
      installedAtHm = unit?.currentHm ?? null;
    }

    const created = await prisma.unitComponent.create({
      data: {
        serialNumber: parsed.serialNumber.toUpperCase(),
        name: parsed.name,
        componentType: parsed.componentType,
        unitId: parsed.unitId || null,
        installedAtHm,
        componentHm: parsed.componentHm,
        overhaulIntervalHm: parsed.overhaulIntervalHm,
        status: parsed.unitId ? "INSTALLED" : parsed.status,
        notes: parsed.notes || null,
      },
      include: { unit: { select: { code: true, name: true } } },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
