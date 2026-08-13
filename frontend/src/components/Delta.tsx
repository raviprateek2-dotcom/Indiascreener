/**
 * The only sanctioned way to render a gain/loss figure anywhere in the
 * app. Color-only gain/loss encoding fails ~8% of men (red-green color
 * blindness) and fails screen readers outright, so every render carries
 * three redundant signals: color, a directional glyph, and an aria-label
 * -- never just color. See docs/DESIGN_SYSTEM.md.
 *
 * `value` is the raw signed number (e.g. price change or % change).
 * `format` controls display: "percent" appends "%", "absolute" doesn't.
 * A value of exactly 0 is neutral -- no gain or loss color, no arrow.
 */
type DeltaProps = {
  value: number;
  format?: "percent" | "absolute";
  decimals?: number;
  className?: string;
};

export function Delta({ value, format = "percent", decimals = 2, className = "" }: DeltaProps) {
  const isZero = value === 0;
  const isPositive = value > 0;

  const magnitude = Math.abs(value).toFixed(decimals);
  const suffix = format === "percent" ? "%" : "";
  const sign = isZero ? "" : isPositive ? "+" : "-";
  const arrow = isZero ? "" : isPositive ? "▲" : "▼";

  const colorClass = isZero
    ? "text-text-secondary"
    : isPositive
      ? "text-gain"
      : "text-loss";

  const direction = isZero ? "unchanged" : isPositive ? "up" : "down";
  const ariaLabel = `${direction} ${magnitude}${format === "percent" ? " percent" : ""}`;

  return (
    <span className={`tabular-nums font-sans ${colorClass} ${className}`}>
      <span className="sr-only">{ariaLabel}</span>
      <span aria-hidden="true">
        {arrow} {sign}
        {magnitude}
        {suffix}
      </span>
    </span>
  );
}
