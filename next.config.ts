import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/pl/dojazd", destination: "/pl/poradniki", permanent: false },
      {
        source: "/pl/dojazd-noca",
        destination: "/pl/poradniki",
        permanent: false,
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
      { source: "/en/transport", destination: "/en/guides", permanent: false },
      { source: "/en/late-night", destination: "/en/guides", permanent: false },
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
        ],
      },
    ];
  },
};
export default config;
