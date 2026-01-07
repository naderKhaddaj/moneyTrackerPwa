/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: "dist",
  webpack(config, { dev }) {
    // Disable filesystem caching in dev to avoid stale vendor chunk references
    if (dev) {
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
