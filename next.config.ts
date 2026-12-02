import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Internal, fully authenticated dashboard app: every page is request-scoped
  // (session/role-dependent), so static prerendering/Cache Components has no
  // upside here and only adds build-time constraints. Keep the standard
  // per-request rendering model.
  output: "standalone",
  // Required for Tailwind v4's @theme processing and utility-class
  // generation in the PRODUCTION build (`next build`, what the Dockerfile
  // runs) — `next dev` tolerates its absence (some dev-only fallback),
  // which is why removing this earlier passed a dev smoke test but broke
  // Tailwind in the actual Docker build: the compiled CSS ended up with
  // only font-face rules and custom properties, zero utility classes,
  // rendering every page as unstyled structure. Found via a real browser
  // session, not caught by `next build`'s own (non-fatal) warning about
  // this.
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
