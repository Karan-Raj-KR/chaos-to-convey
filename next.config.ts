import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const cspDirectives = [
  "default-src 'self'",
  isProd
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  "connect-src 'self' https://router.project-osrm.org https://api.open-meteo.com",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  async rewrites() {
    if (!process.env.VERCEL) return [];
    return {
      beforeFiles: [
        { source: "/api/incidents", destination: "/api/hub/incidents" },
        { source: "/api/tracking/:token", destination: "/api/hub/tracking/:token" },
        { source: "/api/coordinator", destination: "/api/hub/coordinator" },
        { source: "/api/coordinator/session", destination: "/api/hub/coordinator/session" },
        { source: "/api/swarm", destination: "/api/hub/swarm" },
        { source: "/api/swarm/batch", destination: "/api/hub/swarm/batch" },
        { source: "/api/warehouse", destination: "/api/hub/warehouse" },
        { source: "/api/weather", destination: "/api/hub/weather" },
        { source: "/api/audio-triage", destination: "/api/hub/audio-triage" },
      ],
    };
  },
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), geolocation=(self), microphone=(self)",
      },
      { key: "Content-Security-Policy", value: cspDirectives },
    ];
    if (isProd) {
      securityHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
