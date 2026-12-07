import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createPmTemplateSchema = z.object({
  code: z.string().trim().min(2, "Kode template PM wajib diisi"),
  name: z.string().trim().min(3, "Nama template PM wajib diisi"),
  unitModel: z.string().trim().min(2, "Model unit wajib diisi"),
  intervalHm: z.coerce.number().int().min(50, "Interval HM minimal 50"),
  description: z.string().trim().optional().nullable(),
  items: z
    .array(
      z.object({
        partId: z.string().trim().min(1),
        qtyRequired: z.coerce.number().int().min(1),
      })
    )
    .default([]),
});

export async function GET() {
  try {
    const templates = await prisma.pmTemplate.findMany({
      include: {
        items: {
          include: {
            part: {
              select: {
                id: true,
                partNumber: true,
                name: true,
                uom: true,
                stock: { select: { qtyOnHand: true, qtyReserved: true } },
              },
            },
          },
        },
      },
      orderBy: [{ unitModel: "asc" }, { intervalHm: "asc" }],
    });
    return NextResponse.json({ data: templates });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createPmTemplateSchema.parse(body);

    const created = await prisma.pmTemplate.create({
      data: {
        code: parsed.code.toUpperCase(),
        name: parsed.name,
        unitModel: parsed.unitModel,
        intervalHm: parsed.intervalHm,
        description: parsed.description || null,
        items: {
          create: parsed.items.map((it) => ({
            partId: it.partId,
            qtyRequired: it.qtyRequired,
          })),
        },
      },
      include: {
        items: {
          include: { part: { select: { partNumber: true, name: true, uom: true } } },
        },
      },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
