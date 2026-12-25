import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  ID_PATTERN, normaliseDestination, normaliseTrip, type Destination, type Trip,
} from "./model";

// Trip data lives as JSON files in a PRIVATE GitHub repository, one commit per
// save. In local development without a token it falls back to ./.trip-data.
//   destinations.json     shared destination catalogue
//   trips/<id>.json       one file per trip

export class ConflictError extends Error {}
export class StoreError extends Error {}

type StoredFile = { text: string; version: string };

const repo = () => process.env.TRIPS_GITHUB_REPO ?? "";
const token = () => process.env.TRIPS_GITHUB_TOKEN ?? "";
const onGitHub = () => Boolean(repo() && token());
const localDir = () => process.env.TRIPS_DATA_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), ".trip-data");

export const isStoreConfigured = () => onGitHub() || process.env.NODE_ENV !== "production";

async function github(file: string, init?: RequestInit): Promise<Response> {
  const api = process.env.TRIPS_GITHUB_API ?? "https://api.github.com";
  try {
    return await fetch(`${api}/repos/${repo()}/contents/${file}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token()}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "trip-planner",
      },
    });
  } catch {
    throw new StoreError("GitHub could not be reached. Try again in a moment.");
  }
}

function fail(res: Response): never {
  throw new StoreError(
    res.status === 401 || res.status === 403
      ? "GitHub refused access. Check that TRIPS_GITHUB_TOKEN is valid and can read and write Contents."
      : `GitHub returned an error (${res.status}).`,
  );
}

const hash = (text: string) => createHash("sha1").update(text).digest("hex");

async function read(file: string): Promise<StoredFile | null> {
  if (onGitHub()) {
    const res = await github(file);
    if (res.status === 404) return null;
    if (!res.ok) fail(res);
    const body = (await res.json()) as { content: string; sha: string };
    return { text: Buffer.from(body.content, "base64").toString("utf8"), version: body.sha };
  }
  try {
    const text = await readFile(path.join(localDir(), file), "utf8");
    return { text, version: hash(text) };
  } catch {
    return null;
  }
}

/** `version` is the one last read; null means "create, must not exist yet". */
async function write(
  file: string, text: string, version: string | null, message: string,
): Promise<string> {
  if (onGitHub()) {
    const res = await github(file, {
      method: "PUT",
      body: JSON.stringify({
        message,
        content: Buffer.from(text, "utf8").toString("base64"),
        ...(version ? { sha: version } : {}),
      }),
    });
    if (res.status === 409 || res.status === 422) throw new ConflictError();
    if (!res.ok) fail(res);
    return ((await res.json()) as { content: { sha: string } }).content.sha;
  }
  const current = await read(file);
  if ((current?.version ?? null) !== version) throw new ConflictError();
  const target = path.join(localDir(), file);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, text);
  return hash(text);
}

async function tripIds(): Promise<string[]> {
  let names: string[];
  if (onGitHub()) {
    const res = await github("trips");
    if (res.status === 404) return [];
    if (!res.ok) fail(res);
    names = ((await res.json()) as { name: string }[]).map((f) => f.name);
  } else {
    names = await readdir(path.join(localDir(), "trips")).catch(() => []);
  }
  return names
    .filter((n) => n.endsWith(".json"))
    .map((n) => n.slice(0, -5))
    .filter((id) => ID_PATTERN.test(id));
}

function parse(file: string, text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new StoreError(`${file} is not valid JSON. Fix or restore it in the data repository.`);
  }
}

export type StoredTrip = { trip: Trip; version: string };

export async function getTrip(id: string): Promise<StoredTrip | null> {
  if (!ID_PATTERN.test(id)) return null;
  const file = `trips/${id}.json`;
  const stored = await read(file);
  if (!stored) return null;
  return {
    trip: { ...normaliseTrip(parse(file, stored.text)), id },
    version: stored.version,
  };
}

export async function listTrips(): Promise<StoredTrip[]> {
  const found = await Promise.all((await tripIds()).map(getTrip));
  return found
    .filter((t): t is StoredTrip => t !== null)
    .sort((a, b) => a.trip.start.localeCompare(b.trip.start) || a.trip.title.localeCompare(b.trip.title));
}

export async function saveTrip(trip: Trip, version: string | null): Promise<StoredTrip> {
  if (!ID_PATTERN.test(trip.id)) throw new StoreError("Invalid trip id.");
  const saved = { ...trip, updatedAt: new Date().toISOString() };
  const next = await write(
    `trips/${trip.id}.json`,
    JSON.stringify(saved, null, 2) + "\n",
    version,
    `${version ? "Update" : "Create"} ${trip.id}`,
  );
  return { trip: saved, version: next };
}

export async function getCatalogue(): Promise<Destination[]> {
  const stored = await read("destinations.json");
  if (!stored) return [];
  const data = parse("destinations.json", stored.text);
  return Array.isArray(data) ? data.map(normaliseDestination).filter((d) => d.id) : [];
}
