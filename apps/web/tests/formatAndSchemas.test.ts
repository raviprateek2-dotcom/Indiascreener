import { describe, expect, it } from 'vitest';
import { buildCsv, formatCurrencyCr, formatNumber, formatSignedDelta } from '../src/lib/format';
import { StatusResponseSchema } from '../src/lib/schemas';

describe('formatters & Zod contracts', () => {
  it('formats Indian and International number grouping cleanly', () => {
    expect(formatNumber(1234567.89, 'en-IN')).toBe('12,34,567.89');
    expect(formatNumber(1234567.89, 'en-US')).toBe('1,234,567.89');
    expect(formatCurrencyCr(955260.54, 'en-IN')).toBe('₹ 9,55,260.54 Cr');
    expect(formatNumber(null)).toBe('—');
  });

  it('pairs signed deltas with directional arrows', () => {
    expect(formatSignedDelta(2.4)).toEqual({ text: '▲ +2.40%', tone: 'pos' });
    expect(formatSignedDelta(-1.15)).toEqual({ text: '▼ -1.15%', tone: 'neg' });
    expect(formatSignedDelta(null)).toEqual({ text: '—', tone: 'neutral' });
  });

  it('escapes CSV cells safely', () => {
    const csv = buildCsv(['Name', 'Val'], [['Alpha, Inc.', 42]]);
    expect(csv).toBe('"Name","Val"\n"Alpha, Inc.","42"');
  });

  it('validates /api/v1/status shape and rejects malformed payloads', () => {
    const valid = StatusResponseSchema.safeParse({
      generated_at: '2026-11-26T14:00:00Z',
      overall_status: 'FRESH',
      datasets: {
        prices: { source: 'NSE_BHAVCOPY', as_of: '2026-11-26', status: 'FRESH', row_count: 4972 },
      },
    });
    expect(valid.success).toBe(true);
    expect(StatusResponseSchema.safeParse({ bad: true }).success).toBe(false);
  });
});
