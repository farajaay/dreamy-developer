import Link from "next/link";
import { signOut } from "@/lib/trips/auth";
import { redirect } from "next/navigation";

async function leave() {
  "use server";
  await signOut();
  redirect("/trips/login");
}

export function TopBar() {
  return (
    <header className="topbar">
      <Link href="/trips" className="brand" style={{ color: "inherit", textDecoration: "none" }}>
        <span className="logo" aria-hidden>✦</span>
        <span><b>Trip Atlas</b><small>HOLIDAY PLANNER</small></span>
      </Link>
      <div className="topright">
        <span className="private">Planning only · no bookings</span>
        <form action={leave}><button className="plain">Sign out</button></form>
      </div>
    </header>
  );
}
