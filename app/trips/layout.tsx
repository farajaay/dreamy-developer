import type { Metadata } from "next";
import "./trips.css";

export const metadata: Metadata = {
  title: { absolute: "Trip Atlas" },
  description: "Private trip planner",
  robots: { index: false, follow: false },
};

export default function TripsLayout({ children }: { children: React.ReactNode }) {
  return <div className="ta">{children}</div>;
}
