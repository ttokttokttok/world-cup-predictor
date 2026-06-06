import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // apify-client is a server-only dependency — keep it out of the client bundle.
  serverExternalPackages: ["apify-client"],
  // This app is meant to be embedded as a live preview in the examples gallery.
  // Allow framing; the gallery and this app are both first-party demos.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "ALLOWALL" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors *",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
