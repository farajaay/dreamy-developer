"use client";

import { usePathname } from "next/navigation";

/** Hides the marketing header, footer and analytics inside the private trip planner. */
export function PublicOnly({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return pathname === "/trips" || pathname.startsWith("/trips/") ? null : children;
}
