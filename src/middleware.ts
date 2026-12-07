import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  // Aplikasi menggunakan REST API (/api/*) dan tidak menggunakan Next.js Server Actions.
  // Tolak request scanner bot yang mengirim header next-action agar log tetap bersih.
  if (request.headers.has("next-action")) {
    return new NextResponse("Invalid request", { status: 400 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
