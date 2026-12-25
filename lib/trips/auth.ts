import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isStoreConfigured } from "./store";

// Separate from the admin login: this password opens the trip planner only.
const COOKIE = "trips_session";
const MAX_AGE = 30 * 24 * 60 * 60;
export const MIN_PASSWORD = 10;

const password = () => process.env.TRIPS_PASSWORD ?? "";
export const isTripsConfigured = () => password().length >= MIN_PASSWORD && isStoreConfigured();

const digest = (s: string) => createHash("sha256").update(s).digest();

// Keyed on the GitHub token plus the password, so changing either signs everyone out.
const sign = (payload: string) =>
  createHmac("sha256", digest(`${process.env.TRIPS_GITHUB_TOKEN ?? "local"}\n${password()}`))
    .update(`trips:${payload}`)
    .digest("base64url");

const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

export async function signIn(input: string): Promise<boolean> {
  if (!isTripsConfigured()) return false;
  if (!same(input, password())) {
    await new Promise((r) => setTimeout(r, 1000)); // slows guessing
    return false;
  }
  const issued = Date.now().toString();
  (await cookies()).set(COOKIE, `${issued}.${sign(issued)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return true;
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function isSignedIn(): Promise<boolean> {
  // Read the cookie first so Next.js never prerenders a page that calls this.
  const [issued, sig] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!isTripsConfigured()) return false;
  if (!issued || !sig || !same(sig, sign(issued))) return false;
  const age = (Date.now() - Number(issued)) / 1000;
  return age >= 0 && age < MAX_AGE;
}
