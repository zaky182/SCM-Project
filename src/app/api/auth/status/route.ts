import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-error";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [userCount, user] = await Promise.all([
      prisma.user.count(),
      getCurrentUser(),
    ]);

    return NextResponse.json({
      hasUsers: userCount > 0,
      user,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
