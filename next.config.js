/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    loader: "custom",
    loaderFile: "./lib/imgloader.ts",
  },

  experimental: {
    serverActions: {
      bodySizeLimit: "12mb", // photo uploads are capped at 10 MB in submitData
    },
  },

};

module.exports = nextConfig
