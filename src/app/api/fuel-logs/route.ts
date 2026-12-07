import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createFuelSchema = z.object({
  unitId: z.string().trim().min(1, "Unit wajib dipilih"),
  fluidType: z
    .enum(["SOLAR", "OLI_ENGINE", "OLI_HIDROLIK", "OLI_TRANSMISI", "GREASE"])
    .default("SOLAR"),
  liters: z.coerce.number().positive("Jumlah liter harus lebih dari 0"),
  hmReading: z.coerce.number().min(0, "Nilai HM tidak valid"),
  filledBy: z.string().trim().min(2, "Nama petugas pengisian wajib diisi"),
  notes: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const logs = await prisma.fuelLog.findMany({
      include: {
        unit: { select: { id: true, code: true, name: true, model: true } },
      },
      orderBy: { filledAt: "desc" },
      take: 60,
    });

    // Ringkasan rata-rata Fuel Ratio (SOLAR) per unit
    const solarByUnit = new Map<
      string,
      { unitCode: string; unitName: string; totalLiters: number; totalHmDelta: number; fills: number }
    >();

    for (const log of logs) {
      if (log.fluidType !== "SOLAR") continue;
      const cur = solarByUnit.get(log.unitId) ?? {
        unitCode: log.unit.code,
        unitName: log.unit.name,
        totalLiters: 0,
        totalHmDelta: 0,
        fills: 0,
      };
      cur.totalLiters += log.liters;
      if (log.hmDelta && log.hmDelta > 0) cur.totalHmDelta += log.hmDelta;
      cur.fills += 1;
      solarByUnit.set(log.unitId, cur);
    }

    const ratioSummary = Array.from(solarByUnit.values()).map((s) => ({
      ...s,
      avgRatio: s.totalHmDelta > 0 ? Number((s.totalLiters / s.totalHmDelta).toFixed(2)) : null,
    }));

    return NextResponse.json({ data: logs, ratioSummary });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createFuelSchema.parse(body);

    const created = await prisma.$transaction(async (tx) => {
      const unit = await tx.unit.findUniqueOrThrow({ where: { id: parsed.unitId } });

      let hmDelta: number | null = null;
      let fuelRatio: number | null = null;

      if (parsed.fluidType === "SOLAR") {
        const lastSolar = await tx.fuelLog.findFirst({
          where: { unitId: unit.id, fluidType: "SOLAR" },
          orderBy: { filledAt: "desc" },
        });
        if (lastSolar && parsed.hmReading > lastSolar.hmReading) {
          hmDelta = Number((parsed.hmReading - lastSolar.hmReading).toFixed(1));
          fuelRatio = Number((parsed.liters / hmDelta).toFixed(2));
        }
      }

      const log = await tx.fuelLog.create({
        data: {
          docNumber: generateDocNumber("FL"),
          unitId: unit.id,
          fluidType: parsed.fluidType,
          liters: parsed.liters,
          hmReading: parsed.hmReading,
          hmDelta,
          fuelRatio,
          filledBy: parsed.filledBy,
          notes: parsed.notes || null,
        },
        include: { unit: { select: { code: true, name: true } } },
      });

      if (parsed.hmReading > unit.currentHm) {
        await tx.unit.update({
          where: { id: unit.id },
          data: { currentHm: parsed.hmReading },
        });
      }

      return log;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
