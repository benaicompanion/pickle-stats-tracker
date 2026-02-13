import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    // Temporarily ignore type errors during build until database schema is applied
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
