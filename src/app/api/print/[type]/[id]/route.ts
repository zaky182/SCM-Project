import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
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
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ type: string; id: string }> }
) {
  try {
    const { type, id } = await context.params;
    const currentUser = await getCurrentUser();
    if (currentUser?.role === "VENDOR" && type !== "po") {
      return NextResponse.json(
        { error: "Akun Vendor hanya dapat mencetak dokumen Purchase Order miliknya." },
        { status: 403 }
      );
    }

    const profile =
      (await prisma.companyProfile.findUnique({ where: { id: "default" } })) ??
      DEFAULT_PROFILE;

    let document: unknown = null;

    if (type === "po") {
      const po = await prisma.purchaseOrder.findUniqueOrThrow({
        where: { id },
        include: {
          vendor: true,
          pr: {
            include: {
              workOrder: { select: { woNumber: true, unit: { select: { code: true, model: true } } } },
            },
          },
          items: {
            include: {
              part: { select: { partNumber: true, name: true, uom: true } },
            },
          },
        },
      });
      if (currentUser?.role === "VENDOR" && po.vendorId !== currentUser.vendorId) {
        return NextResponse.json(
          { error: "Anda tidak memiliki izin mengakses Purchase Order vendor lain." },
          { status: 403 }
        );
      }
      document = po;
    } else if (type === "pr") {
      document = await prisma.purchaseRequisition.findUniqueOrThrow({
        where: { id },
        include: {
          workOrder: { select: { woNumber: true, title: true, unit: { select: { code: true, model: true } } } },
          items: {
            include: {
              part: { select: { partNumber: true, name: true, uom: true, binLocation: { select: { code: true } } } },
            },
          },
          rfqQuotes: {
            include: { vendor: { select: { name: true, code: true } } },
          },
        },
      });
    } else if (type === "wo") {
      document = await prisma.workOrder.findUniqueOrThrow({
        where: { id },
        include: {
          unit: true,
          materialRequests: {
            include: {
              items: {
                include: {
                  part: { select: { partNumber: true, name: true, uom: true, binLocation: { select: { code: true } } } },
                },
              },
            },
          },
          goodsIssues: {
            include: {
              items: {
                include: {
                  part: { select: { partNumber: true, name: true, uom: true } },
                },
              },
            },
          },
        },
      });
    } else if (type === "gi") {
      document = await prisma.goodsIssue.findUniqueOrThrow({
        where: { id },
        include: {
          workOrder: {
            select: { woNumber: true, title: true, unit: { select: { code: true, name: true, model: true } } },
          },
          mr: { select: { mrNumber: true } },
          items: {
            include: {
              part: { select: { partNumber: true, name: true, uom: true, binLocation: { select: { code: true } } } },
            },
          },
        },
      });
    } else if (type === "gr") {
      document = await prisma.goodsReceipt.findUniqueOrThrow({
        where: { id },
        include: {
          po: { select: { poNumber: true, etaDate: true } },
          items: {
            include: {
              part: { select: { partNumber: true, name: true, uom: true, binLocation: { select: { code: true } } } },
            },
          },
        },
      });
    } else if (type === "return") {
      document = await prisma.materialReturn.findUniqueOrThrow({
        where: { id },
        include: {
          workOrder: {
            select: { woNumber: true, unit: { select: { code: true, model: true } } },
          },
          part: { select: { partNumber: true, name: true, uom: true } },
        },
      });
    } else if (type === "core-return") {
      document = await prisma.coreReturn.findUniqueOrThrow({
        where: { id },
        include: {
          workOrder: {
            select: { woNumber: true, title: true, unit: { select: { code: true, model: true } } },
          },
          part: { select: { partNumber: true, name: true, uom: true } },
        },
      });
    } else {
      return NextResponse.json({ error: "Tipe dokumen cetak tidak dikenal." }, { status: 400 });
    }

    return NextResponse.json({ profile, type, document });
  } catch (error) {
    return handleApiError(error);
  }
}
