/**
 * Edge-safe session auth for the investigation app.
 *
 * Reuses the SAME credentials as the main site — set ADMIN_PASSWORD and
 * ADMIN_SESSION_SECRET to the same values and the same password unlocks both.
 * Uses Web Crypto (HMAC-SHA256) so it runs in Next middleware (edge) as well as
 * Node route handlers. When the env vars are unset, auth is disabled and the
 * app is open (so local testing needs no setup).
 */

export const COOKIE_NAME = "iia_session";
export const MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days

export function authConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_SESSION_SECRET);
}

function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return base64url(new Uint8Array(sig));
}

/** Create a signed `<issuedAt>.<sig>` token. */
export async function createToken(): Promise<string> {
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  const issuedAt = Date.now().toString();
  return `${issuedAt}.${await hmac(issuedAt, secret)}`;
}

/** Verify a token's signature and age. */
export async function verifyToken(raw: string | undefined): Promise<boolean> {
  if (!raw) return false;
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  if (!secret) return false;
  const [issuedAt, sig] = raw.split(".");
  if (!issuedAt || !sig) return false;
  const expected = await hmac(issuedAt, secret);
  if (sig.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) return false;
  const issued = Number(issuedAt);
  if (!Number.isFinite(issued)) return false;
  return (Date.now() - issued) / 1000 < MAX_AGE_SECONDS;
}
