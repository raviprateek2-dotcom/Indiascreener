import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [".next/**", "node_modules/**"],
  },
  {
    rules: {
      // A leading underscore means "deliberately unused". This codebase
      // relies on that in test mocks: `vi.fn(() => ...)` infers a
      // zero-arity signature, so `mock.calls` types as `[]` and reading
      // call[0] fails to compile. Declaring the parameters is the fix
      // and they are unused by design. Without this rule the convention
      // costs a warning per mock, and warnings nobody can act on are
      // how real ones get ignored.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
];

export default config;
