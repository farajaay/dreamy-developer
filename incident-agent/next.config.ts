import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
