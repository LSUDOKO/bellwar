import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No cacheComponents: every page reads live chain data, and vinext on Workers
  // would otherwise require a cache backend.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
