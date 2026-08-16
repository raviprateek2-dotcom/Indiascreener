import withBundleAnalyzer from "@next/bundle-analyzer";
import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // `standalone` output matters for the production Dockerfile: it produces
  // a minimal, self-contained server bundle instead of requiring the full
  // node_modules tree in the final image.
  output: "standalone",
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ["recharts", "cmdk", "sonner"],
  },
  async redirects() {
    return [
      {
        source: "/company/:slug",
        destination: "/stocks/:slug",
        permanent: true, // 301 redirect for SEO
      },
    ];
  },
};

const configWithAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
})(nextConfig);

export default withSentryConfig(configWithAnalyzer, {
  silent: true,
  // `disableLogger` (the option this project's docs/examples typically
  // show) is deprecated as of this installed SDK version -- confirmed
  // for real from the actual `next dev` log output, not assumed still
  // current. This is its replacement.
  webpack: {
    treeshake: {
      removeDebugLogging: true,
    },
  },
  // Source-map upload needs a Sentry org/project/auth token, none of
  // which exist yet (see .env.example's Prompt 9 section) -- explicit
  // opt-out rather than letting the build silently attempt and skip it.
  // Errors still report fine without this; stack traces just won't be
  // de-minified on Sentry's side until a real project is wired up here.
  sourcemaps: {
    disable: true,
  },
});
