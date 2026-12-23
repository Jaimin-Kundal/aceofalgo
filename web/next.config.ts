import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a test build run without touching the folder a live server is using.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // A bot.py may be 1 MB, plus a little for the form around it.
  experimental: { serverActions: { bodySizeLimit: "1200kb" } },
  // Lessons and sample league data are read from disk when pages refresh.
  outputFileTracingIncludes: { "/**": ["./data/**/*.json", "./content/**/*"] },
};

export default nextConfig;
