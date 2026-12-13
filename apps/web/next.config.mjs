import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiOrigin = process.env.INDISCREENER_API_ORIGIN || 'https://indiscreener-api.vercel.app';
const useTrustedPreview = process.env.VERCEL_ENV === 'preview' && process.env.INDISCREENER_TRUSTED_PREVIEW === '1';
const destination = (path) => useTrustedPreview ? '/api/screener-preview' + path : apiOrigin + path;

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
      { source: '/api/v1/:path*', destination: destination('/api/v1/:path*') },
      { source: '/health', destination: destination('/health') },
      { source: '/ready', destination: destination('/ready') },
      { source: '/metrics', destination: destination('/metrics') },
    ];
  },
};

export default nextConfig;
