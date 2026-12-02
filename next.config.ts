import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Internal, fully authenticated dashboard app: every page is request-scoped
  // (session/role-dependent), so static prerendering/Cache Components has no
  // upside here and only adds build-time constraints. Keep the standard
  // per-request rendering model.
  output: "standalone",
};

export default nextConfig;
