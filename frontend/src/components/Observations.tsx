/**
 * Rule-based factual observations — Neutral, mechanical statements
 * with triggered thresholds inline.
 */

import { Card } from "./Card";

export function Observations({
  observations,
  roceThresholdPct,
}: {
  observations: string[];
  roceThresholdPct: number;
}) {
  if (observations.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-2 pt-2" aria-labelledby="observations-heading">
      <div>
        <h2
          id="observations-heading"
          className="font-display text-section-heading text-text-primary"
        >
          Observations
        </h2>
        <p className="pt-1 text-body text-text-secondary">
          Mechanical observations generated from stored data, not analysis or
          opinion. Each one names the threshold that produced it — the ROCE
          check below uses {roceThresholdPct}%, a fixed default rather than a
          value tailored to this company.
        </p>
      </div>

      <Card
        variant="default"
        padding="none"
        className="border-l-4 border-l-accent overflow-hidden"
      >
        <ul className="flex flex-col gap-3 px-5 py-4 divide-y divide-border/20">
          {observations.map((observation) => (
            <li
              key={observation}
              className="flex items-start gap-2.5 text-body text-text-primary pt-2 first:pt-0"
            >
              <span aria-hidden="true" className="text-accent font-bold mt-0.5 select-none">
                •
              </span>
              <span className="leading-relaxed">{observation}</span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
