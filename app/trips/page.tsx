import { redirect } from "next/navigation";
import { TripList } from "@/components/trips/TripList";
import { TopBar } from "@/components/trips/TopBar";
import { isSignedIn } from "@/lib/trips/auth";
import { totals, tripOptions } from "@/lib/trips/model";
import { getCatalogue, listTrips, StoreError } from "@/lib/trips/store";

async function load() {
  try {
    return { data: await Promise.all([listTrips(), getCatalogue()]), problem: "" };
  } catch (e) {
    if (e instanceof StoreError) return { data: null, problem: e.message };
    throw e;
  }
}

export default async function TripsPage() {
  if (!(await isSignedIn())) redirect("/trips/login");
  const { data, problem } = await load();
  const cards = data?.[0].map(({ trip, version }) => {
    const options = tripOptions(data[1], trip);
    const choice = options.find((o) => o.id === trip.choice);
    const costs = options.filter((o) => trip.short.includes(o.id)).map((o) => totals(o, trip).total);
    return {
      trip, version,
      preferred: choice ? { city: choice.city, total: totals(choice, trip).total } : null,
      lowest: costs.length ? Math.min(...costs) : null,
    };
  });
  return (
    <>
      <TopBar />
      <div className="page">
        <div className="intro">
          <div>
            <span className="eyebrow"><span className="live-dot" />Your travel workspace</span>
            <h1>Choose the right holiday.</h1>
            <p>Every trip is a file you own, with its full history kept.</p>
          </div>
        </div>
        {cards ? <TripList cards={cards} /> : <p className="alert" role="alert">{problem}</p>}
      </div>
    </>
  );
}
