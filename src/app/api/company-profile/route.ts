import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const DEFAULT_PROFILE = {
  id: "default",
  companyName: "PT HARAPAN MITRA LESTARI",
  tagline: "Plant Maintenance & Supply Chain Management",
  address: "Alamat Site / Kantor belum diatur",
  phone: "",
  email: "",
  logoUrl: "/company-logo.png",
  poTerms:
    "1. Barang yang dikirim harus sesuai spesifikasi Part Number pada PO.\n2. Cantumkan Nomor PO pada Surat Jalan dan Invoice.\n3. Barang rusak atau tidak sesuai akan dikembalikan atas biaya vendor.",
  appBaseUrl: "https://scm.hml.my.id",
  n8nWebhookUrl: "",
  n8nWebhookSecret: "",
};

const updateSchema = z.object({
  companyName: z.string().trim().min(2, "Nama perusahaan wajib diisi"),
  tagline: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  logoUrl: z.string().trim().min(1).default("/company-logo.png"),
  poTerms: z.string().trim().optional().nullable(),
  appBaseUrl: z.string().trim().optional().nullable(),
  n8nWebhookUrl: z.string().trim().optional().nullable(),
  n8nWebhookSecret: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const profile = await prisma.companyProfile.findUnique({
      where: { id: "default" },
    });
    return NextResponse.json({ data: profile ?? DEFAULT_PROFILE });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = updateSchema.parse(body);

    const payload = {
      companyName: parsed.companyName,
      tagline: parsed.tagline || null,
      address: parsed.address || null,
      phone: parsed.phone || null,
      email: parsed.email || null,
      logoUrl: parsed.logoUrl || "/company-logo.png",
      poTerms: parsed.poTerms || null,
      appBaseUrl: parsed.appBaseUrl || "https://scm.hml.my.id",
      n8nWebhookUrl: parsed.n8nWebhookUrl || null,
      n8nWebhookSecret: parsed.n8nWebhookSecret || null,
    };

    const saved = await prisma.companyProfile.upsert({
      where: { id: "default" },
      update: payload,
      create: {
        id: "default",
        ...payload,
      },
    });

    return NextResponse.json({ data: saved });
  } catch (error) {
    return handleApiError(error);
  }
}
