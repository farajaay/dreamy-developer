import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Server-side proxy (BFF) to the FastAPI backend.
 *
 * The browser calls same-origin `/api/backend/...` (gated by proxy.ts auth);
 * this route forwards to the backend and injects the secret BACKEND_API_TOKEN
 * server-side, so the token never reaches the client. The backend URL is a
 * server-only env var (not NEXT_PUBLIC).
 */

export const runtime = "nodejs";

const BACKEND = (process.env.BACKEND_INTERNAL_URL || "http://localhost:8000").replace(/\/$/, "");
const TOKEN = process.env.BACKEND_API_TOKEN;

async function handle(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path } = await ctx.params;
  const target = `${BACKEND}/${(path || []).join("/")}${req.nextUrl.search}`;

  const headers = new Headers();
  const ct = req.headers.get("content-type");
  if (ct) headers.set("content-type", ct);
  if (TOKEN) headers.set("authorization", `Bearer ${TOKEN}`);

  const method = req.method;
  const init: RequestInit & { duplex?: "half" } = { method, headers };
  if (method !== "GET" && method !== "HEAD") {
    init.body = req.body;
    init.duplex = "half"; // required when streaming a request body
  }

  let resp: Response;
  try {
    resp = await fetch(target, init);
  } catch {
    return NextResponse.json({ detail: "Backend unreachable." }, { status: 502 });
  }

  // Stream the response back; carry only content-type to avoid header mismatches.
  const out = new NextResponse(resp.body, { status: resp.status });
  const rct = resp.headers.get("content-type");
  if (rct) out.headers.set("content-type", rct);
  return out;
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;
