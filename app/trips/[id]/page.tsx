import { notFound, redirect } from "next/navigation";
import { Planner } from "@/components/trips/Planner";
import { TopBar } from "@/components/trips/TopBar";
import { isSignedIn } from "@/lib/trips/auth";
import { getCatalogue, listTrips, StoreError } from "@/lib/trips/store";

async function load() {
  try {
    return { data: await Promise.all([listTrips(), getCatalogue()]), problem: "" };
  } catch (e) {
    if (e instanceof StoreError) return { data: null, problem: e.message };
    throw e;
  }
}

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) redirect("/trips/login");
  const { id } = await params;
  const { data, problem } = await load();
  if (!data)
    return (
      <>
        <TopBar />
        <div className="page"><p className="alert" role="alert">{problem}</p></div>
      </>
    );
  const [trips, catalogue] = data;
  const current = trips.find((t) => t.trip.id === id);
  if (!current) notFound();
  const tabs = trips
    .filter((t) => !t.trip.archived || t.trip.id === id)
    .map(({ trip }) => ({ id: trip.id, title: trip.title, icon: trip.icon, start: trip.start }));
  return <Planner key={id} initial={current.trip} version={current.version} catalogue={catalogue} tabs={tabs} />;
}
