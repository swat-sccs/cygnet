/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig = {
  // The Docker image runs .next/standalone/server.js.
  output: "standalone",
  poweredByHeader: false,

  images: {
    loader: "custom",
    loaderFile: "./lib/imgloader.ts",
  },

  experimental: {
    serverActions: {
      bodySizeLimit: "12mb", // photo uploads are capped at 10 MB in submitData
    },
  },

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

module.exports = nextConfig;
