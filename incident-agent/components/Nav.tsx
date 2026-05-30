"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/cases", label: "Cases" },
  { href: "/intake", label: "Intake" },
  { href: "/physics", label: "Physics" },
  { href: "/reconstruct", label: "3D Reconstruct" },
  { href: "/methodology", label: "Methodology" },
  { href: "/agent", label: "AI Agent" },
  { href: "/docs", label: "Docs" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-[color:var(--color-line)] bg-[color:var(--color-bg)]/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-[color:var(--color-amber)] text-sm font-bold text-[color:var(--color-bg)]">
            ⌖
          </span>
          <span className="mono text-sm tracking-tight">
            incident<span className="text-[color:var(--color-amber)]">.agent</span>
          </span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {LINKS.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  active
                    ? "bg-[color:var(--color-panel-2)] text-[color:var(--color-fg)]"
                    : "text-[color:var(--color-muted)] hover:text-[color:var(--color-fg)]"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
