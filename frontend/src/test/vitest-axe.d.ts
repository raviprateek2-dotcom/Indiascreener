import type { AxeMatchers } from "vitest-axe/matchers";

// vitest-axe@0.1.0 ships its matcher type under a global `Vi.Assertion`
// namespace (the Vitest 1.x extension point). Vitest 3.2.7 (this repo's
// pinned version) instead declares `Assertion<T>` in `@vitest/expect` and
// re-exports it from the "vitest" package -- but augmenting
// "@vitest/expect" directly doesn't merge into what a test file sees
// through "vitest"'s re-export. `@testing-library/jest-dom`'s own vitest
// types (types/vitest.d.ts) augment "vitest" directly for exactly this
// reason; this follows the same working pattern instead of vitest-axe's
// stale one.
declare module "vitest" {
  // `T` must be declared (unused though it is here, since AxeMatchers takes
  // no generic) and defaulted to `any` to match vitest's own
  // `Assertion<T = any>` exactly -- otherwise TS treats this as a
  // different interface and silently fails to merge it.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any, @typescript-eslint/no-empty-object-type
  interface Assertion<T = any> extends AxeMatchers {}
}

export {};
