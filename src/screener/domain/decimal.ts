import { Decimal } from "decimal.js";

// Configure high precision arithmetic (30 significant digits, ROUND_HALF_UP)
Decimal.set({ precision: 30, rounding: Decimal.ROUND_HALF_UP });

export class ExactDecimal {
  private val: Decimal;

  constructor(value: number | string | Decimal | ExactDecimal) {
    if (value instanceof ExactDecimal) {
      this.val = value.val;
    } else if (value instanceof Decimal) {
      this.val = value;
    } else if (typeof value === "number") {
      this.val = new Decimal(value.toString());
    } else {
      this.val = new Decimal(value || "0");
    }
  }

  static from(
    value: number | string | Decimal | ExactDecimal | null | undefined,
  ): ExactDecimal {
    if (value === null || value === undefined) return new ExactDecimal("0");
    return new ExactDecimal(value);
  }

  plus(other: ExactDecimal | string | number): ExactDecimal {
    const o =
      other instanceof ExactDecimal ? other.val : new Decimal(other.toString());
    return new ExactDecimal(this.val.plus(o));
  }

  minus(other: ExactDecimal | string | number): ExactDecimal {
    const o =
      other instanceof ExactDecimal ? other.val : new Decimal(other.toString());
    return new ExactDecimal(this.val.minus(o));
  }

  times(other: ExactDecimal | string | number): ExactDecimal {
    const o =
      other instanceof ExactDecimal ? other.val : new Decimal(other.toString());
    return new ExactDecimal(this.val.times(o));
  }

  /**
   * Safe division: returns null if denominator is zero
   */
  divOrNull(denominator: ExactDecimal | string | number): ExactDecimal | null {
    const den =
      denominator instanceof ExactDecimal
        ? denominator.val
        : new Decimal(denominator.toString());
    if (den.isZero()) {
      return null;
    }
    return new ExactDecimal(this.val.dividedBy(den));
  }

  /**
   * Safe percentage: (numerator / denominator) * 100
   * If denominator <= 0 and requirePositiveDenominator is true (e.g. ROE with negative equity), returns null.
   */
  static safePercentage(
    numerator: ExactDecimal | string | number,
    denominator: ExactDecimal | string | number,
    requirePositiveDenominator = true,
  ): ExactDecimal | null {
    const num =
      numerator instanceof ExactDecimal
        ? numerator.val
        : new Decimal(numerator.toString());
    const den =
      denominator instanceof ExactDecimal
        ? denominator.val
        : new Decimal(denominator.toString());

    if (den.isZero()) return null;
    if (requirePositiveDenominator && den.isNegative()) return null;

    const ratio = num.dividedBy(den);
    return new ExactDecimal(ratio.times(100));
  }

  /**
   * CAGR calculation: ((endVal / startVal) ^ (1 / years) - 1) * 100
   * Safely returns null if startVal <= 0 or endVal <= 0 or years <= 0
   */
  static safeCAGR(
    startVal: ExactDecimal | string | number,
    endVal: ExactDecimal | string | number,
    years: number,
  ): ExactDecimal | null {
    const s =
      startVal instanceof ExactDecimal
        ? startVal.val
        : new Decimal(startVal.toString());
    const e =
      endVal instanceof ExactDecimal
        ? endVal.val
        : new Decimal(endVal.toString());

    if (
      years <= 0 ||
      s.isZero() ||
      s.isNegative() ||
      e.isZero() ||
      e.isNegative()
    ) {
      return null;
    }

    const ratio = e.dividedBy(s);
    const exponent = new Decimal(1).dividedBy(new Decimal(years));
    const power = ratio.toPower(exponent);
    const cagr = power.minus(1).times(100);
    return new ExactDecimal(cagr);
  }

  isZero(): boolean {
    return this.val.isZero();
  }

  isPositive(): boolean {
    return this.val.isPositive() && !this.val.isZero();
  }

  isNegative(): boolean {
    return this.val.isNegative();
  }

  gt(other: ExactDecimal | string | number): boolean {
    const o =
      other instanceof ExactDecimal ? other.val : new Decimal(other.toString());
    return this.val.gt(o);
  }

  lt(other: ExactDecimal | string | number): boolean {
    const o =
      other instanceof ExactDecimal ? other.val : new Decimal(other.toString());
    return this.val.lt(o);
  }

  gte(other: ExactDecimal | string | number): boolean {
    const o =
      other instanceof ExactDecimal ? other.val : new Decimal(other.toString());
    return this.val.gte(o);
  }

  equals(other: ExactDecimal | string | number): boolean {
    const o =
      other instanceof ExactDecimal ? other.val : new Decimal(other.toString());
    return this.val.equals(o);
  }

  round(decimalPlaces = 2): ExactDecimal {
    return new ExactDecimal(
      this.val.toDecimalPlaces(decimalPlaces, Decimal.ROUND_HALF_UP),
    );
  }

  toFixed(decimalPlaces = 2): string {
    return this.val.toFixed(decimalPlaces);
  }

  toNumber(): number {
    return this.val.toNumber();
  }

  toString(): string {
    return this.val.toString();
  }
}
