import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // LMDB is a native module; it must be loaded by Node, not bundled.
  serverExternalPackages: ["lmdb"],
  cacheComponents: true,
  partialPrefetching: true,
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
