"use client";

/**
 * Theme control — BUILD_PLAN.md Prompt 8.
 *
 * Three options, not a two-state switch. A binary toggle has to pick an
 * initial side, which silently overwrites "follow my OS" the first time
 * it's touched — and there is then no way back to it. Naming System as
 * its own choice keeps the default reachable.
 *
 * Radios rather than buttons because that is what this is: one choice
 * from three, mutually exclusive. Screen readers announce the group and
 * the selected member for free, and arrow-key navigation works without
 * any key handling here.
 */

import { useId } from "react";

import { useTheme } from "@/components/ThemeProvider";
import type { ThemePreference } from "@/lib/theme";

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export function ThemeToggle() {
  const { preference, setPreference } = useTheme();
  const name = useId();

  return (
    <fieldset className="flex items-center gap-1 rounded-md border border-border p-0.5">
      <legend className="sr-only">Colour theme</legend>
      {OPTIONS.map((option) => {
        const selected = preference === option.value;
        return (
          <label
            key={option.value}
            className={[
              "cursor-pointer rounded px-2 py-1 text-label uppercase transition-colors",
              selected
                ? "bg-elevated text-text-primary"
                : "text-text-secondary hover:text-text-primary",
            ].join(" ")}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={selected}
              onChange={() => setPreference(option.value)}
              // Visually hidden but still focusable, so the control keeps
              // real radio semantics and keyboard behaviour instead of
              // being a div that looks like one.
              className="sr-only"
            />
            {option.label}
          </label>
        );
      })}
    </fieldset>
  );
}
