// Guards against `npm run build` in a development environment.
//
// Building with NODE_ENV=development mixes React's dev and production
// bundles and leaves the hook dispatcher null, which surfaces as
// `Cannot read properties of null (reading 'use'/'useContext')` during
// prerender and aborts the build (see frontend/Dockerfile and
// src/app/global-error.tsx for the full history). The production image
// build sets NODE_ENV=production *before* `npm run build`, so this guard
// passes there; it only fires when someone runs `npm run build` inside the
// dev container (NODE_ENV=development), catching the trap that otherwise
// costs an hour of chasing a phantom "build is broken".
if (process.env.NODE_ENV === "development") {
  console.error(
    "\n\x1b[31m✖ Refusing to `next build` with NODE_ENV=development.\x1b[0m\n" +
      "This produces a broken bundle (null React hook dispatcher), not a real failure.\n" +
      "Build the production image via docker-compose.yml / frontend/Dockerfile\n" +
      "(they set NODE_ENV=production). Do not run `npm run build` in the dev container.\n",
  );
  process.exit(1);
}
