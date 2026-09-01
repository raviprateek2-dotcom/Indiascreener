import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  saveGuestScreenerRules,
  loadGuestScreenerRules,
  clearGuestScreenerRules,
  saveGuestDcfOverride,
  loadGuestDcfOverride,
  loadAllGuestDcfOverrides,
  clearGuestDcfOverrides,
  addToGuestWatchlist,
  removeFromGuestWatchlist,
  loadGuestWatchlist,
  clearGuestWatchlist,
  drainGuestSandbox,
  hasGuestSandboxState,
} from '@/lib/guestSandbox';

// Use a real-enough in-memory localStorage mock
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();

Object.defineProperty(global, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

beforeEach(() => {
  localStorageMock.clear();
});

describe('guestSandbox — screener rules', () => {
  it('saves and loads screener rules', () => {
    const rules = [
      { metric: 'pe', operator: 'lt', value: '25', value2: '' },
      { metric: 'roce', operator: 'gt', value: '15', value2: '' },
    ];
    saveGuestScreenerRules(rules, 'AND');
    const loaded = loadGuestScreenerRules();
    expect(loaded).not.toBeNull();
    expect(loaded!.rules).toHaveLength(2);
    expect(loaded!.rules[0].metric).toBe('pe');
    expect(loaded!.logic).toBe('AND');
  });

  it('returns null when no screener rules are saved', () => {
    expect(loadGuestScreenerRules()).toBeNull();
  });

  it('clears screener rules', () => {
    saveGuestScreenerRules([{ metric: 'pe', operator: 'lt', value: '20', value2: '' }], 'OR');
    clearGuestScreenerRules();
    expect(loadGuestScreenerRules()).toBeNull();
  });

  it('preserves OR logic', () => {
    saveGuestScreenerRules([{ metric: 'rsi_14', operator: 'lt', value: '40', value2: '' }], 'OR');
    expect(loadGuestScreenerRules()!.logic).toBe('OR');
  });
});

describe('guestSandbox — DCF overrides', () => {
  it('saves and loads a DCF override', () => {
    saveGuestDcfOverride({ symbol: 'HDFCBANK', wacc: 12.5, growthRate: 18 });
    const loaded = loadGuestDcfOverride('HDFCBANK');
    expect(loaded).not.toBeNull();
    expect(loaded!.wacc).toBe(12.5);
    expect(loaded!.growthRate).toBe(18);
  });

  it('loads all DCF overrides as a map', () => {
    saveGuestDcfOverride({ symbol: 'TCS', wacc: 11, growthRate: 15 });
    saveGuestDcfOverride({ symbol: 'INFY', wacc: 10.5, growthRate: 14 });
    const all = loadAllGuestDcfOverrides();
    expect(Object.keys(all)).toHaveLength(2);
    expect(all['TCS'].wacc).toBe(11);
  });

  it('returns null for unknown symbol', () => {
    expect(loadGuestDcfOverride('UNKNOWN_XYZ')).toBeNull();
  });

  it('clears all DCF overrides', () => {
    saveGuestDcfOverride({ symbol: 'RELIANCE', wacc: 9 });
    clearGuestDcfOverrides();
    expect(loadAllGuestDcfOverrides()).toEqual({});
  });
});

describe('guestSandbox — watchlist', () => {
  it('adds symbols and loads them back', () => {
    addToGuestWatchlist('HDFCBANK');
    addToGuestWatchlist('ICICIBANK');
    addToGuestWatchlist('TCS');
    expect(loadGuestWatchlist()).toEqual(['HDFCBANK', 'ICICIBANK', 'TCS']);
  });

  it('does not duplicate symbols', () => {
    addToGuestWatchlist('SBIN');
    addToGuestWatchlist('SBIN');
    expect(loadGuestWatchlist()).toHaveLength(1);
  });

  it('removes a symbol', () => {
    addToGuestWatchlist('TATAMOTORS');
    addToGuestWatchlist('MARUTI');
    removeFromGuestWatchlist('TATAMOTORS');
    const list = loadGuestWatchlist();
    expect(list).not.toContain('TATAMOTORS');
    expect(list).toContain('MARUTI');
  });

  it('returns empty array when nothing saved', () => {
    expect(loadGuestWatchlist()).toEqual([]);
  });

  it('clears watchlist', () => {
    addToGuestWatchlist('WIPRO');
    clearGuestWatchlist();
    expect(loadGuestWatchlist()).toEqual([]);
  });
});

describe('guestSandbox — drain and has-state', () => {
  it('hasGuestSandboxState returns false when empty', () => {
    expect(hasGuestSandboxState()).toBe(false);
  });

  it('hasGuestSandboxState returns true when rules are saved', () => {
    saveGuestScreenerRules([{ metric: 'pe', operator: 'lt', value: '20', value2: '' }], 'AND');
    expect(hasGuestSandboxState()).toBe(true);
  });

  it('drainGuestSandbox returns snapshot and clears all state', () => {
    saveGuestScreenerRules([{ metric: 'roce', operator: 'gt', value: '20', value2: '' }], 'AND');
    saveGuestDcfOverride({ symbol: 'BAJFINANCE', marginOfSafety: 25 });
    addToGuestWatchlist('KOTAKBANK');
    addToGuestWatchlist('AXISBANK');

    const snap = drainGuestSandbox();
    expect(snap.screener?.rules).toHaveLength(1);
    expect(snap.dcfOverrides['BAJFINANCE'].marginOfSafety).toBe(25);
    expect(snap.watchlistSymbols).toContain('KOTAKBANK');
    expect(snap.watchlistSymbols).toContain('AXISBANK');

    // All state should be cleared after drain
    expect(loadGuestScreenerRules()).toBeNull();
    expect(loadAllGuestDcfOverrides()).toEqual({});
    expect(loadGuestWatchlist()).toEqual([]);
    expect(hasGuestSandboxState()).toBe(false);
  });

  it('drainGuestSandbox returns empty snapshot when nothing was saved', () => {
    const snap = drainGuestSandbox();
    expect(snap.screener).toBeNull();
    expect(snap.watchlistSymbols).toEqual([]);
    expect(snap.dcfOverrides).toEqual({});
  });
});
