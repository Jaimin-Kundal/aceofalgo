import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a test build run without touching the folder a live server is using.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Hand logs are read from disk at request time on the match and hand pages.
  outputFileTracingIncludes: {
    "/history/[matchId]": ["./data/**/*.json"],
    "/history/[matchId]/hand/[n]": ["./data/**/*.json"],
    "/api/matches/[matchId]/hands": ["./data/**/*.json"],
  },
};

export default nextConfig;
