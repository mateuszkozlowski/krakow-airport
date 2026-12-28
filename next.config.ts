import type { NextConfig } from "next";

// Console observations only. No enforcement or remote report collector.
const reportOnlyPolicy = [
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/claude-page": ["./prototypes/claude/*.html"],
    "/api/claude-preview": ["./prototypes/claude/*.html"],
    "/api/app": ["./prototypes/claude/*.html", "./public/claude-preview/grafika.js"],
  },
  async redirects() {
    return [
      {
        source: "/pl/dojazd",
        destination: "/pl/dojazd-balice",
        permanent: true,
      },
      {
        source: "/pl/dojazd-noca",
        destination: "/pl/dojazd-balice",
        permanent: true,
      },
      {
        source: "/pl/lot-rano",
        destination: "/pl/mgla-balice",
        permanent: false,
      },
      {
        source: "/pl/balice-zakopane",
        destination: "/pl/poradniki",
        permanent: false,
      },
      {
        source: "/en/transport",
        destination: "/en/getting-to-krakow-airport",
        permanent: true,
      },
      {
        source: "/en/late-night",
        destination: "/en/getting-to-krakow-airport",
        permanent: true,
      },
      {
        source: "/en/early-flight",
        destination: "/en/fog-at-krakow-airport",
        permanent: false,
      },
      {
        source: "/en/airport-to-zakopane",
        destination: "/en/guides",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Content-Security-Policy-Report-Only",
            value: reportOnlyPolicy,
          },
        ],
      },
      {
        source: "/claude-preview/:file(.*\\.(?:woff|ttf))",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // Revalidate scripts after ten minutes; versioned scene URLs load updates immediately.
        source: "/claude-preview/:file(.*\\.js)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=600, must-revalidate" },
        ],
      },
      {
        source: "/pobierz/:file(.*\\.apk)",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="krk-flights.apk"' },
          { key: "Cache-Control", value: "public, max-age=300, must-revalidate" },
        ],
      },
      {
        source: "/pobierz/wersja.json",
        headers: [
          { key: "Cache-Control", value: "public, max-age=300, must-revalidate" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
      {
        source: "/claude-preview/:file(.*\\.(?:css|webp|jpg))",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};
export default config;
