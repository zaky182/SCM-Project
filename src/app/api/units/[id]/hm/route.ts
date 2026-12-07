import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

const hmLogSchema = z.object({
  hmValue: z.coerce.number().min(0, "Nilai HM tidak boleh negatif"),
  kmValue: z.coerce.number().min(0).optional().nullable(),
  recordedBy: z.string().trim().min(2, "Nama pencatat wajib diisi"),
  notes: z.string().trim().optional().nullable(),
  allowMeterReset: z.boolean().optional().default(false),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = hmLogSchema.parse(body);

    const result = await prisma.$transaction(async (tx) => {
      const unit = await tx.unit.findUniqueOrThrow({ where: { id } });

      if (!parsed.allowMeterReset && parsed.hmValue < unit.currentHm) {
        throw new Error(
          `HM baru (${parsed.hmValue}) lebih kecil dari HM terakhir (${unit.currentHm}). Centang opsi reset meter jika hourmeter diganti.`
        );
      }

      const log = await tx.hmLog.create({
        data: {
          unitId: id,
          hmValue: parsed.hmValue,
          kmValue: parsed.kmValue ?? null,
          recordedBy: parsed.recordedBy,
          notes: parsed.notes || null,
        },
      });

      const updatedUnit = await tx.unit.update({
        where: { id },
        data: {
          currentHm: parsed.hmValue,
          ...(parsed.kmValue !== undefined && parsed.kmValue !== null
            ? { currentKm: parsed.kmValue }
            : {}),
        },
      });

      return { log, unit: updatedUnit };
    });

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
