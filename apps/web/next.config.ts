import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Load these from node_modules instead of bundling them: resvg is a native .node
  // binary and fontkit reads its own data files at runtime.
  serverExternalPackages: ["@resvg/resvg-js", "fontkit"],
  // The print engine reads these font files at runtime; ship them with the server routes.
  outputFileTracingIncludes: {
    "/api/**/*": ["./assets/fonts/**/*"],
  },
  experimental: {
    // Enables forbidden() / unauthorized() + forbidden.tsx (used by requireAdmin).
    authInterrupts: true,
  },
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
