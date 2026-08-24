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
  {
    // Scoped to components and pages, not `src/lib`: `useThemeColors.ts`
    // legitimately needs a hardcoded dark-palette fallback for the
    // window before any DOM exists to read a real token from, and
    // `theme.ts` needs one deliberately-jarring fallback colour to make
    // a missing token visibly wrong rather than invisible.
    //
    // BUILD_PLAN Prompt 8's design-system verification says to
    // "spot-check for hardcoded values bypassing the system". Thirteen
    // accumulated before anything caught the first one — this is that
    // check made automatic instead of dependent on someone remembering
    // to look. Matches hex both as a full literal (`"#566173"`) and as a
    // substring (`"bg-[#566173]"`, `"1px solid #566173"`), which is where
    // most of the original thirteen actually lived.
    files: ["src/components/**/*.{ts,tsx}", "src/app/**/*.{ts,tsx}"],
    ignores: ["src/app/global-error.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?\\b/]",
          message:
            "Raw hex colour. Use a design token (Tailwind class, var(--color-x), or useThemeColors for SVG/canvas) — see docs/DESIGN_SYSTEM.md.",
        },
        {
          selector: "TemplateElement[value.raw=/#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?\\b/]",
          message:
            "Raw hex colour. Use a design token (Tailwind class, var(--color-x), or useThemeColors for SVG/canvas) — see docs/DESIGN_SYSTEM.md.",
        },
        {
          selector: "Literal[value=/(text|bg|border)-(emerald|rose|amber|indigo|teal|purple|violet|cyan|sky|lime)-\\d{3}/]",
          message:
            "Raw Tailwind palette color violation. Use a semantic token (e.g. text-gain, text-loss, text-accent, bg-badge-*, text-consensus-*) instead.",
        },
        {
          selector: "TemplateElement[value.raw=/(text|bg|border)-(emerald|rose|amber|indigo|teal|purple|violet|cyan|sky|lime)-\\d{3}/]",
          message:
            "Raw Tailwind palette color violation. Use a semantic token (e.g. text-gain, text-loss, text-accent, bg-badge-*, text-consensus-*) instead.",
        },
      ],
    },
  },
  {
    // global-error.tsx is the one screen that must render when the CSS
    // pipeline itself may be what's broken — its own docstring states
    // the constraint ("must not depend on the CSS pipeline it's
    // reporting an error about", "hook-free beyond its props"), which
    // rules out both design tokens and useTheme. Hardcoded values there
    // are the considered choice, not an oversight to flag.
    files: ["src/app/global-error.tsx"],
    rules: {
      "no-restricted-syntax": "off",
    },
  },
];

export default config;
