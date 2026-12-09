import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "hml_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

export interface CurrentUser {
  id: string;
  username: string;
  name: string;
  email: string | null;
  role: UserRole;
  vendorId: string | null;
  vendorName: string | null;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Administrator",
  PLANT_MANAGER: "Plant Manager / Supervisor",
  PLANT_PLANNER: "Plant Planner / Admin",
  MECHANIC_OPERATOR: "Mekanik / Operator",
  SCM_MANAGER: "SCM Manager",
  PURCHASING: "Purchasing Officer",
  WAREHOUSE: "Warehouse Keeper",
  VENDOR: "Vendor Portal",
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await prisma.userSession.create({
    data: { token, userId, expiresAt },
  });
  return token;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await prisma.userSession.findUnique({
    where: { token },
    include: {
      user: {
        include: { vendor: { select: { name: true } } },
      },
    },
  });

  if (!session || session.expiresAt < new Date() || !session.user.isActive) {
    return null;
  }

  return {
    id: session.user.id,
    username: session.user.username,
    name: session.user.name,
    email: session.user.email,
    role: session.user.role,
    vendorId: session.user.vendorId,
    vendorName: session.user.vendor?.name ?? null,
  };
}

export async function requireAuth(allowedRoles?: UserRole[]): Promise<
  | { user: CurrentUser; errorResponse?: undefined }
  | { user?: undefined; errorResponse: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Sesi login tidak ditemukan atau sudah kedaluwarsa. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: `Akses ditolak untuk role ${ROLE_LABELS[user.role]}.` },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}
