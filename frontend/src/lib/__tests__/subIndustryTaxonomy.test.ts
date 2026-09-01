import { describe, it, expect } from 'vitest';
import {
  TAXONOMY,
  buildSymbolIndex,
  getSubIndustryForSymbol,
  findSubIndustry,
  allSubIndustries,
} from '@/lib/subIndustryTaxonomy';

describe('subIndustryTaxonomy', () => {
  it('builds a non-empty taxonomy with at least 5 sectors', () => {
    expect(TAXONOMY.length).toBeGreaterThanOrEqual(5);
    for (const sector of TAXONOMY) {
      expect(sector.slug).toBeTruthy();
      expect(sector.label).toBeTruthy();
      expect(sector.industries.length).toBeGreaterThan(0);
    }
  });

  it('every sub-industry has at least 1 sample symbol', () => {
    for (const sector of TAXONOMY) {
      for (const industry of sector.industries) {
        for (const si of industry.subIndustries) {
          expect(si.sampleSymbols.length, `${si.label} needs sample symbols`).toBeGreaterThan(0);
          expect(si.description.length, `${si.label} needs a description`).toBeGreaterThan(10);
        }
      }
    }
  });

  it('buildSymbolIndex indexes known symbols correctly', () => {
    const idx = buildSymbolIndex();
    expect(idx.size).toBeGreaterThan(30);

    const hdfc = idx.get('HDFCBANK');
    expect(hdfc).toBeDefined();
    expect(hdfc?.sectorSlug).toBe('financials');
    expect(hdfc?.industrySlug).toBe('banks');
    expect(hdfc?.subIndustrySlug).toBe('large-cap-banks');

    const tcs = idx.get('TCS');
    expect(tcs).toBeDefined();
    expect(tcs?.sectorSlug).toBe('information-technology');
  });

  it('getSubIndustryForSymbol returns null for unknown symbols', () => {
    const result = getSubIndustryForSymbol('UNKNOWN_XYZ_999');
    expect(result).toBeNull();
  });

  it('findSubIndustry retrieves a sub-industry by slug', () => {
    const si = findSubIndustry('gold-loans');
    expect(si).not.toBeNull();
    expect(si?.label).toBe('Gold Loans');
    expect(si?.sampleSymbols).toContain('MUTHOOTFIN');
  });

  it('findSubIndustry returns null for unknown slug', () => {
    expect(findSubIndustry('nonexistent-slug-abc')).toBeNull();
  });

  it('allSubIndustries returns a flat list with sectorLabel and industryLabel', () => {
    const flat = allSubIndustries();
    expect(flat.length).toBeGreaterThan(15);
    for (const entry of flat) {
      expect(entry.sectorLabel).toBeTruthy();
      expect(entry.industryLabel).toBeTruthy();
      expect(entry.slug).toBeTruthy();
    }
  });

  it('no duplicate sub-industry slugs across the taxonomy', () => {
    const flat = allSubIndustries();
    const slugs = flat.map((s) => s.slug);
    const unique = new Set(slugs);
    expect(unique.size).toBe(slugs.length);
  });
});
