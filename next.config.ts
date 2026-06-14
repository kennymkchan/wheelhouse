import type { NextConfig } from "next";

// Fully static, local-first app: no server, no API routes, all state in the
// browser. `output: export` lets it deploy anywhere (Vercel, GitHub Pages, S3…).
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
