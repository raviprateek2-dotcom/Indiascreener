"use client";

import type { Rule } from "@/components/RuleBuilder";

type PresetData = {
  slug: string;
  name: string;
  description?: string;
  query: Record<string, unknown>;
};

function queryToRules(query: Record<string, unknown>): Rule[] {
  const conditions = Array.isArray(query.conditions) ? query.conditions : [];
  const flat = conditions.filter(
    (node): node is Record<string, unknown> =>
      typeof node === "object" &&
      node !== null &&
      (node as { type?: string }).type === "condition",
  );
  if (flat.length === 0 || flat.length !== conditions.length) {
    return [{ metric: "pe", operator: "lt", value: "", value2: "" }];
  }

  return flat.map((condition) => {
    const value = condition.value;
    return {
      metric: String(condition.metric),
      operator: String(condition.operator),
      value: Array.isArray(value) ? String(value[0]) : String(value),
      value2: Array.isArray(value) ? String(value[1]) : "",
    };
  });
}

export function ScreenerPresets({
  presets,
  onSelect,
}: {
  presets: PresetData[];
  onSelect: (rules: Rule[], logic: "AND" | "OR") => void;
}) {
  if (presets.length === 0) return null;

  return (
    <section aria-labelledby="presets-heading" className="flex flex-col gap-2">
      <h2
        id="presets-heading"
        className="text-label uppercase text-text-secondary"
      >
        Start from a preset
      </h2>
      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <button
            key={preset.slug}
            type="button"
            onClick={() =>
              onSelect(
                queryToRules(preset.query),
                preset.query.logic === "OR" ? "OR" : "AND",
              )
            }
            title={preset.description}
            className="rounded border border-border px-3 py-1.5 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:bg-surface press-scale"
          >
            {preset.name}
          </button>
        ))}
      </div>
    </section>
  );
}
