/** @type {import('next').NextConfig} */
const nextConfig = {
  // `standalone` output matters for the production Dockerfile: it produces
  // a minimal, self-contained server bundle instead of requiring the full
  // node_modules tree in the final image.
  output: "standalone",
  reactStrictMode: true,
};

export default nextConfig;
