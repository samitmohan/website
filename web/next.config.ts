import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: false,
  images: { unoptimized: true },
  // CSS inlined into the HTML: one less render-blocking request. Measured 2026-12-07 on throttled slow 4G at 4x CPU:
  // first paint / 552 -> 340 ms, /about 612 -> 340, /blog/inference 804 -> 688; client navigations carry ~9 KB br more.
  experimental: { inlineCss: true },
};

export default nextConfig;
