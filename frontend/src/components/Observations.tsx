/**
 * Rule-based factual observations — BUILD_PLAN_V2 Prompt 18b, replacing
 * the rejected "Pros & Cons" framing (Conflict Register C1).
 *
 * Every string in `observations` is a neutral, mechanical statement
 * with its triggering threshold already inline (see
 * company_detail.py::build_observations_section) — there is no
 * per-item classification here, no green tick or red cross, and no
 * icon standing in for one. A single flat list, one bullet style,
 * because splitting these into "positive"/"negative" columns is
 * exactly the judgement this prompt's kill criterion forbids (no
 * first-party score, scale, or buy/sell/hold phrasing reaching a
 * rendered page).
 */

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
    <section className="flex flex-col gap-4 pt-10" aria-labelledby="observations-heading">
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
      <ul className="flex flex-col gap-2.5 rounded-md border border-border bg-surface px-5 py-4">
        {observations.map((observation) => (
          <li key={observation} className="flex gap-2.5 text-body text-text-primary">
            <span aria-hidden="true" className="text-text-secondary">
              •
            </span>
            <span>{observation}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
