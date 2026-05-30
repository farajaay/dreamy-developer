import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authConfigured, verifyToken, COOKIE_NAME } from "@/lib/auth";

/**
 * Password gate for the whole app (Next 16 "proxy" convention). Disabled (open)
 * when ADMIN_PASSWORD / ADMIN_SESSION_SECRET are unset. The login page and its
 * API routes stay reachable so a signed-out user can authenticate.
 */
export async function proxy(req: NextRequest) {
  if (!authConfigured()) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (pathname === "/login" || pathname.startsWith("/api/login") || pathname.startsWith("/api/logout")) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (await verifyToken(token)) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("from", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // Run on everything except Next internals and static asset files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpe?g|svg|gif|webp|ico|txt|xml)$).*)"],
};
