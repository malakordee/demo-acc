import type { NextConfig } from "next";

/**
 * Static build (`bun run build` → out/), the same way as the other demos: no Node on the server, upload
 * the folder to the web server (demo.365-monitor.com).
 *
 * Under a sub-path (https://demo.365-monitor.com/demo-acc/) build with
 * `NEXT_BASE_PATH=/demo-acc bun run build` (or `bun run build:dist`); asset URLs read it through src/lib/base-path.ts.
 */
const basePath = process.env.NEXT_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath ?? "" },
  // /map → /map/index.html, so a plain web server serves it without rewrites
  trailingSlash: true,
  // a static export has no server-side image optimiser
  images: { unoptimized: true },
  devIndicators: false,
};

export default nextConfig;
