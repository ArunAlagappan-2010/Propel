import type { NextConfig } from "next";

const securityHeaders = [
  // No one may frame Propel (clickjacking on login / 2FA / admin).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      // The page's old name; links to it are already out there.
      { source: "/how-it-works", destination: "/innovation-tank", permanent: true },
      // Both steps now happen on the student's Home.
      { source: "/consent-pending", destination: "/app", permanent: false },
      { source: "/signup/parent-email", destination: "/app", permanent: false },
    ];
  },
  // Nearly every route in Propel is per-user and auth-gated (reads cookies /
  // Supabase session on every request), so Cache Components' static-by-default
  // model fights the grain of this app — e.g. Supabase's own token-expiry
  // check calls Date.now() deep inside @supabase/ssr, which Cache Components
  // flags as an uncached dynamic read on every Server Component that touches
  // auth. Turning it off gets back plain per-request rendering everywhere.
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
