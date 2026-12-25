import "server-only";
import { isSignedIn } from "./auth";
import { ConflictError, StoreError } from "./store";

const MAX_BODY = 700_000; // GitHub's contents API returns files inline up to 1 MB

const error = (status: number, message: string) => Response.json({ error: message }, { status });

/** Auth, body parsing and error mapping shared by the trip endpoints. */
export async function handle(
  request: Request,
  run: (body: Record<string, unknown>) => Promise<unknown>,
): Promise<Response> {
  if (!(await isSignedIn())) return error(401, "Your session has ended. Sign in again.");
  const text = await request.text();
  if (text.length > MAX_BODY) return error(413, "That is too large to save.");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return error(400, "That is not valid trip data.");
  try {
    return Response.json(await run(body as Record<string, unknown>));
  } catch (e) {
    if (e instanceof ConflictError) return error(409, "This trip was changed somewhere else.");
    if (e instanceof StoreError) return error(502, e.message);
    console.error("trips api:", e);
    return error(500, "Something went wrong while saving.");
  }
}
