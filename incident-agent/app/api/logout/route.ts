import { NextResponse } from "next/server";
import { COOKIE_NAME } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: Request) {
  // new URL("/login", req.url) drops any basePath, so prepend it explicitly.
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const res = NextResponse.redirect(new URL(`${base}/login`, req.url));
  res.cookies.delete(COOKIE_NAME);
  return res;
}
