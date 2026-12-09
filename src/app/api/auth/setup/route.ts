import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, hashPassword, setSessionCookie } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

const setupSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter")
    .regex(/^[a-zA-Z0-9._-]+$/, "Username hanya boleh huruf, angka, titik, garis bawah, atau strip"),
  name: z.string().trim().min(2, "Nama lengkap wajib diisi"),
  email: z.string().trim().email("Format email tidak valid").optional().or(z.literal("")),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export async function POST(request: NextRequest) {
  try {
    const existingCount = await prisma.user.count();
    if (existingCount > 0) {
      return NextResponse.json(
        { error: "Akun Admin pertama sudah pernah dibuat. Silakan login." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = setupSchema.parse(body);

    const admin = await prisma.user.create({
      data: {
        username: parsed.username.toLowerCase(),
        name: parsed.name,
        email: parsed.email || null,
        passwordHash: hashPassword(parsed.password),
        role: "ADMIN",
        isActive: true,
      },
    });

    const token = await createSession(admin.id);
    const response = NextResponse.json(
      {
        data: {
          id: admin.id,
          username: admin.username,
          name: admin.name,
          role: admin.role,
        },
      },
      { status: 201 }
    );
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
