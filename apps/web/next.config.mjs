import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiOrigin =
  process.env.INDISCREENER_API_ORIGIN || "https://indiscreener-api.vercel.app";
const apiConnectOrigin = (() => {
  try {
    return new URL(apiOrigin).origin;
  } catch {
    return "https://indiscreener-api.vercel.app";
  }
})();
const isProd = process.env.NODE_ENV === "production";
const useTrustedPreview =
  process.env.VERCEL_ENV === "preview" &&
  process.env.INDISCREENER_TRUSTED_PREVIEW === "1";
const destination = (path) =>
  useTrustedPreview ? "/api/screener-preview" + path : apiOrigin + path;

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${apiConnectOrigin}`,
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "geolocation=(), microphone=(), camera=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  ...(process.env.VERCEL
    ? {}
    : { outputFileTracingRoot: path.resolve(__dirname, "../..") }),
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  async redirects() {
    return [
      { source: "/design.html", destination: "/design", permanent: true },
      { source: "/screener", destination: "/screens", permanent: true },
      { source: "/company", destination: "/companies", permanent: true },
      { source: "/feed", destination: "/markets", permanent: true },
      { source: "/bulk-deals", destination: "/markets", permanent: true },
    ];
  },
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: destination("/api/v1/:path*") },
      { source: "/health", destination: destination("/health") },
      { source: "/ready", destination: destination("/ready") },
    ];
  },
};

export default nextConfig;
