import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Las pantallas visitadas o precargadas desde el menú se reutilizan 30 s al volver a ellas; guardar algo (router.refresh) las invalida.
  experimental: { serverActions: { bodySizeLimit: "20mb" }, staleTimes: { dynamic: 30, static: 30 } },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
