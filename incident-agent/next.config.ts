import type { NextConfig } from "next";

// When served as a zone under the main site's domain, set
// NEXT_PUBLIC_BASE_PATH=/investigation (build-time). Leave unset to serve at
// the root (standalone deploy). basePath makes Next serve pages AND assets
// under the prefix, so no separate assetPrefix/rewrite is needed (Next 15+).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  basePath: basePath || undefined,
  // Standalone output for a small self-contained Docker image (.next/standalone).
  output: "standalone",
  // This app lives in a subdirectory of a larger repo. Pin roots to this folder
  // so the parent lockfile isn't picked up and tracing is scoped correctly.
  outputFileTracingRoot: __dirname,
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
