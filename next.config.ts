import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["pg"],
  async headers() {
    return [
      {
        source: "/config-headers",
        headers: [{ key: "x-cap-config-header", value: "next-config" }],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "x-content-type-options", value: "nosniff" },
          {
            key: "referrer-policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/redirect/source",
        destination: "/redirect/target",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/rewrite/source",
        destination: "/api/rewrite-target",
      },
    ];
  },
};

export default nextConfig;
