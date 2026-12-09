import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

const updateUserSchema = z.object({
  isActive: z.boolean().optional(),
  role: z
    .enum([
      "ADMIN",
      "PLANT_MANAGER",
      "PLANT_PLANNER",
      "MECHANIC_OPERATOR",
      "SCM_MANAGER",
      "PURCHASING",
      "WAREHOUSE",
      "VENDOR",
    ])
    .optional(),
  vendorId: z.string().trim().optional().nullable(),
  newPassword: z.string().min(6, "Password baru minimal 6 karakter").optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(["ADMIN"]);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateUserSchema.parse(body);

    const data: Record<string, unknown> = {};
    if (parsed.isActive !== undefined) data.isActive = parsed.isActive;
    if (parsed.role) {
      data.role = parsed.role;
      data.vendorId = parsed.role === "VENDOR" ? parsed.vendorId || null : null;
    }
    if (parsed.newPassword) {
      data.passwordHash = hashPassword(parsed.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        isActive: true,
        vendor: { select: { code: true, name: true } },
      },
    });

    if (parsed.isActive === false) {
      await prisma.userSession.deleteMany({ where: { userId: id } });
    }

    return NextResponse.json({ data: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
