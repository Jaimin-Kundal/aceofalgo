import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a test build run without touching the folder a live server is using.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Lessons and sample league data are read from disk when pages refresh.
  outputFileTracingIncludes: { "/**": ["./data/**/*.json", "./content/**/*"] },
};

export default nextConfig;
