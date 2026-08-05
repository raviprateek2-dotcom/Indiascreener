import { describe, expect, it } from "vitest";

import { isThemePreference, resolveTheme, themeInitScript } from "../theme";

describe("resolveTheme", () => {
  it("follows the OS when the preference is 'system'", () => {
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("system", false)).toBe("dark");
  });

  it("an explicit choice overrides the OS either way", () => {
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("dark", true)).toBe("dark");
  });
});

describe("isThemePreference", () => {
  it("accepts exactly the three valid preferences", () => {
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("dark")).toBe(true);
  });

  it("rejects anything else, including a stale or tampered stored value", () => {
    // localStorage is plain text a browser extension or an old app
    // version can write. Falling back to "system" here is what makes
    // that safe rather than a crash on startup.
    expect(isThemePreference("")).toBe(false);
    expect(isThemePreference("Dark")).toBe(false);
    expect(isThemePreference(null)).toBe(false);
    expect(isThemePreference(undefined)).toBe(false);
    expect(isThemePreference(42)).toBe(false);
  });
});

describe("themeInitScript", () => {
  // The inline script duplicates resolveTheme's logic on purpose (see its
  // docstring: it must run standalone before any bundle loads). Nothing
  // stops that copy drifting from the real implementation, so run it
  // for real and check it agrees with resolveTheme across every case it
  // reads from localStorage.
  function runInDom(stored: string | null, systemPrefersLight: boolean): string[] {
    const classes: string[] = [];
    const fakeWindow = {
      localStorage: {
        getItem: () => stored,
      },
      matchMedia: () => ({ matches: systemPrefersLight }),
    };
    const fakeDocument = {
      documentElement: {
        classList: {
          add: (name: string) => classes.push(name),
        },
      },
    };
    // `new Function`, not `eval`: the script under test is our own fixed
    // string, not user input, and it has to run exactly as the browser
    // would run it -- standalone, with no closure over this test's
    // scope. (`no-implied-eval` isn't enabled in this project's ESLint
    // config, so no disable comment is needed here.)
    new Function("window", "document", themeInitScript)(fakeWindow, fakeDocument);
    return classes;
  }

  it.each([
    ["light", false, "light"],
    ["dark", true, "dark"],
    ["system", true, "light"],
    ["system", false, "dark"],
    [null, true, "light"],
    [null, false, "dark"],
    ["garbage", false, "dark"],
  ] as const)("stored=%s, systemLight=%s -> %s", (stored, systemLight, expected) => {
    expect(runInDom(stored, systemLight)).toEqual([expected]);
    expect(resolveTheme(isThemePreference(stored) ? stored : "system", systemLight)).toBe(
      expected,
    );
  });

  it("falls back to dark if localStorage throws", () => {
    const fakeWindow = {
      localStorage: {
        getItem: () => {
          throw new Error("blocked");
        },
      },
      matchMedia: () => ({ matches: true }),
    };
    const classes: string[] = [];
    const fakeDocument = {
      documentElement: { classList: { add: (name: string) => classes.push(name) } },
    };
    new Function("window", "document", themeInitScript)(fakeWindow, fakeDocument);
    expect(classes).toEqual(["dark"]);
  });
});
