import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // BoardStuff is local-first: no telemetry, no external services.
  reactStrictMode: true,
};

export default nextConfig;
