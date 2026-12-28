import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Loaded from node_modules at runtime: it ships optional canvas bindings that don't bundle.
  serverExternalPackages: ["linkedom"],
  // One public address. Only this host is matched, so preview deployments and copies of the project are left alone.
  // Temporary (307), so browsers never remember it if the domain has to change.
  redirects: async () => [
    {
      source: "/:path*",
      has: [{ type: "host", value: "kitaab-fm.vercel.app" }],
      destination: "https://kitaab-fm.sameeranshinde.me/:path*",
      permanent: false,
    },
  ],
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
