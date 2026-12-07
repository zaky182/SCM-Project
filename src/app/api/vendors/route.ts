import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const vendorSchema = z.object({
  code: z.string().trim().min(2, "Kode vendor wajib diisi"),
  name: z.string().trim().min(2, "Nama vendor wajib diisi"),
  contactPerson: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  leadTimeDays: z.coerce.number().int().min(1).default(7),
  notes: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const vendors = await prisma.vendor.findMany({
      include: { _count: { select: { purchaseOrders: true } } },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ data: vendors });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = vendorSchema.parse(body);

    const created = await prisma.vendor.create({
      data: {
        code: parsed.code.toUpperCase(),
        name: parsed.name,
        contactPerson: parsed.contactPerson || null,
        phone: parsed.phone || null,
        email: parsed.email || null,
        leadTimeDays: parsed.leadTimeDays,
        notes: parsed.notes || null,
      },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
