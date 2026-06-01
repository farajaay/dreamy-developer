import type { NextConfig } from "next";

// Multi-zone: serve the incident-investigation app under /investigation on this
// domain by rewriting to its deployment. Set INVESTIGATION_ZONE_URL to the
// investigation app's origin (e.g. https://incident-agent.vercel.app); that app
// must be built with NEXT_PUBLIC_BASE_PATH=/investigation. When the env var is
// unset, no rewrite is added (the link simply doesn't appear).
const zone = process.env.INVESTIGATION_ZONE_URL?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    if (!zone) return [];
    return [
      { source: "/investigation", destination: `${zone}/investigation` },
      { source: "/investigation/:path*", destination: `${zone}/investigation/:path*` },
    ];
  },
};

export default nextConfig;
