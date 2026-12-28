import { describe, expect, it } from 'vitest';
import { marketSessionStatus } from '../../src/screener/ingestion/marketCalendar.js';

describe('Exchange calendar session classification', () => {
  it('distinguishes an exchange holiday, weekend and valid weekday', () => {
    expect(marketSessionStatus('2026-12-25')).toBe('NON_TRADING');
    expect(marketSessionStatus('2026-12-26')).toBe('NON_TRADING');
    expect(marketSessionStatus('2026-12-24')).toBe('TRADING');
  });

  it('never assumes a missing year or invalid civil date is a trading day', () => {
    expect(marketSessionStatus('2030-01-02')).toBe('UNKNOWN');
    expect(marketSessionStatus('2026-02-30')).toBe('UNKNOWN');
    expect(marketSessionStatus('not-a-date')).toBe('UNKNOWN');
  });
});
