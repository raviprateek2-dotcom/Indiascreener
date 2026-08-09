/**
 * SIP & lumpsum projection math — BUILD_PLAN_V2 Prompt 19.
 *
 * Plain compound-interest arithmetic, nothing more. There is no model
 * here, no assumption about real market behaviour, and no attempt to
 * be realistic — the whole point is that this is a projection at a
 * rate the *user* picks, not a forecast this app is making. See
 * SipCalculator.tsx for how that gets said out loud on the page.
 *
 * Monthly compounding for SIP (the universal convention for Indian SIP
 * calculators: contributions land monthly, so the rate compounds
 * monthly too), annual compounding for lumpsum.
 */

export function lumpsumFutureValue(
  principal: number,
  annualRatePct: number,
  years: number,
): number {
  const r = annualRatePct / 100;
  return principal * (1 + r) ** years;
}

/**
 * Standard SIP future-value formula (annuity due -- each month's
 * contribution is assumed to land at the *start* of the month, hence
 * the trailing `* (1 + i)`, the convention every major Indian SIP
 * calculator uses).
 *
 * Hand-verified case: ₹10,000/month at 12% annual for 10 years ->
 * ₹23,23,391 (the commonly-cited reference figure for exactly these
 * inputs) -- see sipCalculator.test.ts.
 */
export function sipFutureValue(
  monthlyAmount: number,
  annualRatePct: number,
  years: number,
): number {
  const i = annualRatePct / 100 / 12;
  const months = years * 12;
  if (months <= 0) return 0;
  if (i === 0) return monthlyAmount * months;
  return monthlyAmount * (((1 + i) ** months - 1) / i) * (1 + i);
}

export type GrowthPoint = { year: number; invested: number; projectedValue: number };

/** One point per year from 0 (nothing invested yet) through `years`,
 * for the growth curve. `invested` is the real running total actually
 * paid in -- never itself compounded -- so the gap between the two
 * lines is legible as "growth from the chosen rate", not folded into
 * one number. */
export function buildGrowthSeries(
  mode: "sip" | "lumpsum",
  amount: number,
  annualRatePct: number,
  years: number,
): GrowthPoint[] {
  const points: GrowthPoint[] = [];
  for (let year = 0; year <= years; year++) {
    if (mode === "lumpsum") {
      points.push({
        year,
        invested: amount,
        projectedValue: lumpsumFutureValue(amount, annualRatePct, year),
      });
    } else {
      points.push({
        year,
        invested: amount * 12 * year,
        projectedValue: sipFutureValue(amount, annualRatePct, year),
      });
    }
  }
  return points;
}
