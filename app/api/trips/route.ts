import { handle } from "@/lib/trips/api";
import { newTrip, slugify, type Trip } from "@/lib/trips/model";
import { getTrip, listTrips, saveTrip, StoreError } from "@/lib/trips/store";

/** Create a trip, or copy one when `copyOf` is given. */
export async function POST(request: Request) {
  return handle(request, async (body) => {
    const title = String(body.title ?? "").trim();
    if (!title) throw new StoreError("Give the trip a name.");
    const taken = new Set((await listTrips()).map((t) => t.trip.id));
    const stem = slugify(title) || "trip";
    let id = stem;
    for (let n = 2; taken.has(id); n++) id = `${stem}-${n}`;

    let source: Partial<Trip> = body as Partial<Trip>;
    if (typeof body.copyOf === "string") {
      const original = await getTrip(body.copyOf);
      if (!original) throw new StoreError("The trip to copy no longer exists.");
      source = {
        ...original.trip,
        choice: "", archived: false, legacyId: "",
        checks: original.trip.checks.map((c) => ({ ...c, done: false })),
      };
    }
    const { trip } = await saveTrip(newTrip({ ...source, id, title }), null);
    return { id: trip.id };
  });
}
