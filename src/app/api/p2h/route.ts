import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateDocNumber } from "@/lib/doc-number";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const p2hSchema = z.object({
  unitId: z.string().trim().min(1, "Unit wajib dipilih"),
  inspectorName: z.string().trim().min(2, "Nama operator/inspektor wajib diisi"),
  shift: z.string().trim().default("SHIFT 1"),
  hmReading: z.coerce.number().min(0, "Nilai HM tidak valid"),
  overallCondition: z.enum(["SAFE", "ATTENTION", "UNSAFE"]).default("SAFE"),
  notes: z.string().trim().optional().nullable(),
  checklist: z
    .array(
      z.object({
        item: z.string().trim().min(1),
        status: z.enum(["OK", "ABNORMAL"]),
        note: z.string().trim().optional().default(""),
      })
    )
    .min(1, "Minimal 1 item ceklist P2H"),
});

export async function GET() {
  try {
    const inspections = await prisma.p2hInspection.findMany({
      include: {
        unit: { select: { code: true, name: true, model: true } },
        backlogs: { select: { id: true, backlogNumber: true, title: true, status: true } },
      },
      orderBy: { inspectedAt: "desc" },
      take: 40,
    });
    return NextResponse.json({ data: inspections });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = p2hSchema.parse(body);

    const created = await prisma.$transaction(async (tx) => {
      const unit = await tx.unit.findUniqueOrThrow({ where: { id: parsed.unitId } });

      const p2h = await tx.p2hInspection.create({
        data: {
          docNumber: generateDocNumber("P2H"),
          unitId: unit.id,
          inspectorName: parsed.inspectorName,
          shift: parsed.shift,
          hmReading: parsed.hmReading,
          overallCondition: parsed.overallCondition,
          checklistJson: parsed.checklist,
          notes: parsed.notes || null,
        },
      });

      // Update HM unit jika HM P2H lebih tinggi dari HM saat ini
      if (parsed.hmReading > unit.currentHm) {
        await tx.hmLog.create({
          data: {
            unitId: unit.id,
            hmValue: parsed.hmReading,
            recordedBy: parsed.inspectorName,
            notes: `Otomatis dari P2H ${p2h.docNumber} (${parsed.shift})`,
          },
        });
        await tx.unit.update({
          where: { id: unit.id },
          data: {
            currentHm: parsed.hmReading,
            ...(parsed.overallCondition === "UNSAFE" ? { status: "BREAKDOWN" } : {}),
          },
        });
      } else if (parsed.overallCondition === "UNSAFE") {
        await tx.unit.update({
          where: { id: unit.id },
          data: { status: "BREAKDOWN" },
        });
      }

      // Buat Backlog otomatis untuk setiap temuan ABNORMAL
      const abnormalItems = parsed.checklist.filter((c) => c.status === "ABNORMAL");
      const createdBacklogs = [];
      for (const item of abnormalItems) {
        const bl = await tx.backlog.create({
          data: {
            backlogNumber: generateDocNumber("BL"),
            unitId: unit.id,
            p2hId: p2h.id,
            title: `Temuan P2H: ${item.item}`,
            description: item.note || parsed.notes || `Temuan abnormal pada ${p2h.docNumber}`,
            priority: parsed.overallCondition === "UNSAFE" ? "P1_CRITICAL" : "P2_HIGH",
            status: "OPEN",
            reportedBy: parsed.inspectorName,
          },
        });
        createdBacklogs.push(bl);
      }

      return { p2h, backlogsCreated: createdBacklogs.length };
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
