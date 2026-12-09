import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter")
    .regex(/^[a-zA-Z0-9._-]+$/, "Username hanya boleh huruf, angka, titik, garis bawah, atau strip"),
  name: z.string().trim().min(2, "Nama lengkap wajib diisi"),
  email: z.string().trim().email("Format email tidak valid").optional().or(z.literal("")),
  password: z.string().min(6, "Password minimal 6 karakter"),
  role: z.enum([
    "ADMIN",
    "PLANT_MANAGER",
    "PLANT_PLANNER",
    "MECHANIC_OPERATOR",
    "SCM_MANAGER",
    "PURCHASING",
    "WAREHOUSE",
    "VENDOR",
  ]),
  vendorId: z.string().trim().optional().nullable(),
});

export async function GET() {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.errorResponse) return auth.errorResponse;

    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        role: true,
        vendorId: true,
        isActive: true,
        createdAt: true,
        vendor: { select: { code: true, name: true } },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({ data: users });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const parsed = createUserSchema.parse(body);

    if (parsed.role === "VENDOR" && !parsed.vendorId) {
      return NextResponse.json(
        { error: "Akun dengan role VENDOR wajib ditautkan ke salah satu perusahaan di Master Vendor." },
        { status: 400 }
      );
    }

    const created = await prisma.user.create({
      data: {
        username: parsed.username.toLowerCase(),
        name: parsed.name,
        email: parsed.email || null,
        passwordHash: hashPassword(parsed.password),
        role: parsed.role,
        vendorId: parsed.role === "VENDOR" ? parsed.vendorId || null : null,
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        role: true,
        vendorId: true,
        isActive: true,
        vendor: { select: { code: true, name: true } },
      },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
