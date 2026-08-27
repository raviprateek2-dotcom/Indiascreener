/**
 * Precision Mathematical Technical Indicator Engine.
 *
 * Implements rolling quantitative algorithms for:
 * - Simple Moving Average (SMA 20, 50, 200)
 * - Exponential Moving Average (EMA 20, 50, 200) with Wilder/Standard smoothing
 * - Bollinger Bands (Upper, Middle, Lower, %B) with 20-period standard deviation
 * - Wilder's Smoothed Relative Strength Index (RSI-14)
 * - Moving Average Convergence Divergence (MACD 12, 26, 9)
 * - Rolling Volume Moving Average (20)
 *
 * Pure TypeScript functions with null safety across all chronological price series.
 */

export function calculateSMA(
  prices: (number | null)[],
  period: number
): (number | null)[] {
  const result: (number | null)[] = new Array(prices.length).fill(null);
  if (prices.length < period) return result;

  let sum = 0;
  let count = 0;

  for (let i = 0; i < prices.length; i++) {
    const val = prices[i];
    if (val !== null && !isNaN(val)) {
      sum += val;
      count++;
    }

    if (i >= period) {
      const oldVal = prices[i - period];
      if (oldVal !== null && !isNaN(oldVal)) {
        sum -= oldVal;
        count--;
      }
    }

    if (i >= period - 1 && count === period) {
      result[i] = Number((sum / period).toFixed(2));
    }
  }

  return result;
}

export function calculateEMA(
  prices: (number | null)[],
  period: number
): (number | null)[] {
  const result: (number | null)[] = new Array(prices.length).fill(null);
  if (prices.length < period) return result;

  const k = 2 / (period + 1);

  // 1. First EMA value is SMA of first valid window
  let initialSum = 0;
  let validCount = 0;
  let firstValidIndex = -1;

  for (let i = 0; i < prices.length; i++) {
    const val = prices[i];
    if (val !== null && !isNaN(val)) {
      initialSum += val;
      validCount++;
      if (validCount === period) {
        firstValidIndex = i;
        result[i] = Number((initialSum / period).toFixed(2));
        break;
      }
    }
  }

  if (firstValidIndex === -1) return result;

  // 2. Subsequent values use recursive EMA formula
  let prevEMA = result[firstValidIndex]!;
  for (let i = firstValidIndex + 1; i < prices.length; i++) {
    const val = prices[i];
    if (val !== null && !isNaN(val)) {
      const currentEMA = val * k + prevEMA * (1 - k);
      result[i] = Number(currentEMA.toFixed(2));
      prevEMA = currentEMA;
    } else {
      result[i] = prevEMA;
    }
  }

  return result;
}

export interface BollingerBandsResult {
  upper: (number | null)[];
  middle: (number | null)[];
  lower: (number | null)[];
  pctB: (number | null)[];
}

export function calculateBollingerBands(
  prices: (number | null)[],
  period = 20,
  multiplier = 2
): BollingerBandsResult {
  const len = prices.length;
  const upper: (number | null)[] = new Array(len).fill(null);
  const middle: (number | null)[] = new Array(len).fill(null);
  const lower: (number | null)[] = new Array(len).fill(null);
  const pctB: (number | null)[] = new Array(len).fill(null);

  const sma = calculateSMA(prices, period);

  for (let i = period - 1; i < len; i++) {
    const mean = sma[i];
    if (mean === null) continue;

    let sumSquares = 0;
    let valid = true;

    for (let j = i - period + 1; j <= i; j++) {
      const p = prices[j];
      if (p === null || isNaN(p)) {
        valid = false;
        break;
      }
      sumSquares += (p - mean) * (p - mean);
    }

    if (valid) {
      const stdev = Math.sqrt(sumSquares / period);
      const u = Number((mean + multiplier * stdev).toFixed(2));
      const l = Number((mean - multiplier * stdev).toFixed(2));
      const currentPrice = prices[i];

      upper[i] = u;
      middle[i] = mean;
      lower[i] = l;

      if (currentPrice !== null && u !== l) {
        pctB[i] = Number(((currentPrice - l) / (u - l)).toFixed(4));
      }
    }
  }

  return { upper, middle, lower, pctB };
}

export function calculateRSI(
  prices: (number | null)[],
  period = 14
): (number | null)[] {
  const result: (number | null)[] = new Array(prices.length).fill(null);
  if (prices.length <= period) return result;

  const changes: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    const curr = prices[i];
    const prev = prices[i - 1];
    if (curr !== null && prev !== null && !isNaN(curr) && !isNaN(prev)) {
      changes.push(curr - prev);
    } else {
      changes.push(0);
    }
  }

  // Initial average gain/loss
  let avgGain = 0;
  let avgLoss = 0;

  for (let i = 0; i < period; i++) {
    const change = changes[i];
    if (change > 0) avgGain += change;
    else avgLoss += Math.abs(change);
  }

  avgGain /= period;
  avgLoss /= period;

  const initialRS = avgLoss === 0 ? 100 : avgGain / avgLoss;
  result[period] = Number((100 - 100 / (1 + initialRS)).toFixed(2));

  // Wilder's Smoothed RSI for subsequent candles
  for (let i = period; i < changes.length; i++) {
    const change = changes[i];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? Math.abs(change) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    if (avgLoss === 0) {
      result[i + 1] = 100;
    } else {
      const rs = avgGain / avgLoss;
      result[i + 1] = Number((100 - 100 / (1 + rs)).toFixed(2));
    }
  }

  return result;
}

export interface MACDResult {
  macd: (number | null)[];
  signal: (number | null)[];
  histogram: (number | null)[];
}

export function calculateMACD(
  prices: (number | null)[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MACDResult {
  const len = prices.length;
  const macd: (number | null)[] = new Array(len).fill(null);
  const signal: (number | null)[] = new Array(len).fill(null);
  const histogram: (number | null)[] = new Array(len).fill(null);

  const emaFast = calculateEMA(prices, fastPeriod);
  const emaSlow = calculateEMA(prices, slowPeriod);

  // 1. MACD Line = Fast EMA - Slow EMA
  const macdValues: (number | null)[] = new Array(len).fill(null);
  for (let i = 0; i < len; i++) {
    const f = emaFast[i];
    const s = emaSlow[i];
    if (f !== null && s !== null) {
      const val = Number((f - s).toFixed(2));
      macd[i] = val;
      macdValues[i] = val;
    }
  }

  // 2. Signal Line = 9-period EMA of MACD Line
  const validMacdIdx = macdValues.findIndex((v) => v !== null);
  if (validMacdIdx !== -1) {
    const trimmedMacd = macdValues.slice(validMacdIdx);
    const signalTrimmed = calculateEMA(trimmedMacd, signalPeriod);

    for (let i = 0; i < signalTrimmed.length; i++) {
      const sigVal = signalTrimmed[i];
      const targetIdx = validMacdIdx + i;
      if (sigVal !== null) {
        signal[targetIdx] = sigVal;
        const macdVal = macd[targetIdx];
        if (macdVal !== null) {
          histogram[targetIdx] = Number((macdVal - sigVal).toFixed(2));
        }
      }
    }
  }

  return { macd, signal, histogram };
}

export function calculateVolumeMA(
  volumes: (number | null)[],
  period = 20
): (number | null)[] {
  return calculateSMA(volumes, period);
}
