import { handle } from "@/lib/trips/api";
import { applyLegacy, newTrip, slugify, type Trip } from "@/lib/trips/model";
import { listTrips, saveTrip, StoreError } from "@/lib/trips/store";

/**
 * Accepts a version-1 Trip Atlas browser backup (updates the matching trips) or
 * a single-trip backup from this tool (always added as a new trip).
 */
export async function POST(request: Request) {
  return handle(request, async (body) => {
    const existing = await listTrips();

    if (body.version === 1 && body.trips && typeof body.trips === "object") {
      const scenarios = body.trips as Record<string, unknown>;
      const matches = existing.filter(
        ({ trip }) => trip.legacyId && Object.hasOwn(scenarios, trip.legacyId),
      );
      if (!matches.length)
        throw new StoreError("No trips here match the scenarios in that backup.");
      // One at a time: parallel commits to one branch collide on GitHub.
      for (const { trip, version } of matches)
        await saveTrip(applyLegacy(trip, scenarios[trip.legacyId]), version);
      return { message: `Updated ${matches.length} trips from your backup.` };
    }

    if (body.version === 2 && typeof body.title === "string") {
      const taken = new Set(existing.map((t) => t.trip.id));
      const stem = slugify(body.title) || "trip";
      let id = stem;
      for (let n = 2; taken.has(id); n++) id = `${stem}-${n}`;
      const { trip } = await saveTrip(
        newTrip({ ...(body as Partial<Trip>), id, title: body.title, legacyId: "" }), null,
      );
      return { message: `Added “${trip.title}”.` };
    }
    throw new StoreError("That file is not a Trip Atlas backup.");
  });
}
