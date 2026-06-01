import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Incident Investigation Agent",
    template: "%s — Incident Investigation Agent",
  },
  description:
    "Major incident investigation, physics reconstruction and 3D evidence agent: evidence intake, physics analysis, 3D scene reconstruction, root-cause analysis and reporting.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Nav />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[color:var(--color-line)] px-4 py-6">
          <div className="mx-auto flex max-w-6xl items-start justify-between gap-4">
            <p className="text-xs text-[color:var(--color-dim)]">
              Decision-support only. All outputs must be reviewed by qualified human investigators,
              engineers and site leadership before formal use. This tool does not assign blame or make
              legal/disciplinary determinations.
            </p>
            <a href={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/api/logout`} className="mono shrink-0 text-[11px] text-[color:var(--color-dim)] hover:text-[color:var(--color-amber)]">
              lock ⎋
            </a>
          </div>
        </footer>
      </body>
    </html>
  );
}
