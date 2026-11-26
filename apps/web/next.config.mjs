/** @type {import('next').NextConfig} */
const apiOrigin = process.env.INDISCREENER_API_ORIGIN || 'https://rea-screener.vercel.app';

const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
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
