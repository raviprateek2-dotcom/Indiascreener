import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiOrigin = process.env.INDISCREENER_API_ORIGIN || 'https://indiscreener-api.vercel.app';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  ...(process.env.VERCEL ? {} : { outputFileTracingRoot: path.resolve(__dirname, '../..') }),
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      { source: '/design.html', destination: '/design', permanent: true },
      { source: '/screener', destination: '/screens', permanent: true },
      { source: '/company', destination: '/companies', permanent: true },
      { source: '/feed', destination: '/markets', permanent: true },
      { source: '/bulk-deals', destination: '/markets', permanent: true },
    ];
  },
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${apiOrigin}/api/v1/:path*` },
      { source: '/health', destination: `${apiOrigin}/health` },
      { source: '/ready', destination: `${apiOrigin}/ready` },
      { source: '/metrics', destination: `${apiOrigin}/metrics` },
    ];
  },
};

export default nextConfig;
