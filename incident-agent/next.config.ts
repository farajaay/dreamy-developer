import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app lives in a subdirectory of a larger repo. Pin the Turbopack root
  // to this folder so the parent lockfile isn't picked up. (Harmless to keep
  // after extracting the app into its own repo.)
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
