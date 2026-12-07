import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createPartSchema = z.object({
  partNumber: z.string().trim().min(2, "Part Number wajib diisi"),
  name: z.string().trim().min(2, "Nama part wajib diisi"),
  category: z
    .enum([
      "FAST_MOVING",
      "SLOW_MOVING",
      "CONSUMABLE",
      "MAJOR_COMPONENT",
      "TYRE",
      "LUBRICANT",
    ])
    .default("FAST_MOVING"),
  uom: z.string().trim().min(1).default("PCS"),
  compatibleModels: z.string().trim().optional().nullable(),
  minStock: z.coerce.number().int().min(0).default(0),
  maxStock: z.coerce.number().int().min(0).default(0),
  reorderPoint: z.coerce.number().int().min(0).default(0),
  requiresCoreReturn: z.boolean().default(false),
  binLocationId: z.string().trim().optional().nullable(),
  interchangePartNumber: z.string().trim().optional().nullable(),
  interchangeBrand: z.string().trim().optional().nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const query = request.nextUrl.searchParams.get("q")?.trim();

    const parts = await prisma.part.findMany({
      where: query
        ? {
            OR: [
              { partNumber: { contains: query, mode: "insensitive" } },
              { name: { contains: query, mode: "insensitive" } },
              {
                interchanges: {
                  some: { altPartNumber: { contains: query, mode: "insensitive" } },
                },
              },
            ],
          }
        : undefined,
      include: {
        binLocation: true,
        stock: true,
        interchanges: true,
      },
      orderBy: { partNumber: "asc" },
    });

    const data = parts.map((p) => {
      const qtyOnHand = p.stock?.qtyOnHand ?? 0;
      const qtyReserved = p.stock?.qtyReserved ?? 0;
      return {
        ...p,
        qtyOnHand,
        qtyReserved,
        qtyAvailable: qtyOnHand - qtyReserved,
      };
    });

    return NextResponse.json({ data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createPartSchema.parse(body);

    const created = await prisma.part.create({
      data: {
        partNumber: parsed.partNumber.toUpperCase(),
        name: parsed.name,
        category: parsed.category,
        uom: parsed.uom.toUpperCase(),
        compatibleModels: parsed.compatibleModels || null,
        minStock: parsed.minStock,
        maxStock: parsed.maxStock,
        reorderPoint: parsed.reorderPoint,
        requiresCoreReturn: parsed.requiresCoreReturn,
        binLocationId: parsed.binLocationId || null,
        stock: {
          create: {
            qtyOnHand: 0,
            qtyReserved: 0,
          },
        },
        ...(parsed.interchangePartNumber
          ? {
              interchanges: {
                create: {
                  altPartNumber: parsed.interchangePartNumber.toUpperCase(),
                  brand: parsed.interchangeBrand || null,
                },
              },
            }
          : {}),
      },
      include: {
        binLocation: true,
        stock: true,
        interchanges: true,
      },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
