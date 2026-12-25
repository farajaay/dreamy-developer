import { handle } from "@/lib/trips/api";
import { normaliseTrip } from "@/lib/trips/model";
import { saveTrip, StoreError } from "@/lib/trips/store";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handle(request, async ({ trip, version }) => {
    if (typeof version !== "string" || !version || !trip)
      throw new StoreError("The save was incomplete. Reload the page and try again.");
    const saved = await saveTrip({ ...normaliseTrip(trip), id }, version);
    return { version: saved.version, updatedAt: saved.trip.updatedAt };
  });
}
