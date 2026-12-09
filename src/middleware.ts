import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/api/auth", "/api/health", "/api/export", "/company-logo.png"];

export function middleware(request: NextRequest) {
  // Aplikasi menggunakan REST API (/api/*) dan tidak menggunakan Next.js Server Actions.
  // Tolak request scanner bot yang mengirim header next-action agar log tetap bersih.
  if (request.headers.has("next-action")) {
    return new NextResponse("Invalid request", { status: 400 });
  }

  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isPublic) {
    return NextResponse.next();
  }

  const hasSession = request.cookies.has("hml_session");
  if (!hasSession) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Sesi login diperlukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
