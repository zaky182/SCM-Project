import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, setSessionCookie, verifyPassword } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { username: parsed.username.toLowerCase() },
      include: { vendor: { select: { name: true } } },
    });

    if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Akun ini sedang dinonaktifkan oleh Administrator." },
        { status: 403 }
      );
    }

    const token = await createSession(user.id);
    const response = NextResponse.json({
      data: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        vendorId: user.vendorId,
        vendorName: user.vendor?.name ?? null,
      },
    });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
