import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@explore-cambo/contracts', '@explore-cambo/validation'],
};

export default nextConfig;
