import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

// Optional comma-separated LAN origins for `next dev` only (set in .env.local). Keeps personal addresses out of the shipped repo.
const DEV_ALLOWED_ORIGINS = (process.env.NEXT_DEV_ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins: DEV_ALLOWED_ORIGINS.length > 0 ? DEV_ALLOWED_ORIGINS : undefined,
  async headers() {
    return [
      {
        headers: securityHeaders,
        source: "/:path*",
      },
      {
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
        source: "/sw.js",
      },
      {
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
        source: "/api/:path*",
      },
    ];
  },
  poweredByHeader: false,
};

export default nextConfig;
