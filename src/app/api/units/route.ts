import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createUnitSchema = z.object({
  code: z.string().trim().min(2, "Kode unit minimal 2 karakter"),
  name: z.string().trim().min(2, "Nama unit wajib diisi"),
  model: z.string().trim().min(2, "Model unit wajib diisi"),
  category: z.string().trim().min(2, "Kategori unit wajib diisi"),
  serialNumber: z.string().trim().optional().nullable(),
  status: z.enum(["READY", "BREAKDOWN", "MAINTENANCE", "STANDBY"]).default("READY"),
  currentHm: z.coerce.number().min(0).default(0),
  currentKm: z.coerce.number().min(0).default(0),
  nextPmHm: z.coerce.number().min(0).optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const units = await prisma.unit.findMany({
      include: {
        _count: {
          select: {
            workOrders: {
              where: { status: { in: ["OPEN", "WAITING_PART", "IN_PROGRESS"] } },
            },
          },
        },
        hmLogs: {
          orderBy: { recordedAt: "desc" },
          take: 3,
        },
      },
      orderBy: { code: "asc" },
    });

    return NextResponse.json({ data: units });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createUnitSchema.parse(body);

    const created = await prisma.unit.create({
      data: {
        code: parsed.code.toUpperCase(),
        name: parsed.name,
        model: parsed.model,
        category: parsed.category,
        serialNumber: parsed.serialNumber || null,
        status: parsed.status,
        currentHm: parsed.currentHm,
        currentKm: parsed.currentKm,
        nextPmHm: parsed.nextPmHm ?? null,
        notes: parsed.notes || null,
      },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
