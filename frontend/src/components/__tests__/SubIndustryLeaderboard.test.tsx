import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import SubIndustryLeaderboard, { type PeerMetrics } from '@/components/SubIndustryLeaderboard';

const PEERS: PeerMetrics[] = [
  {
    symbol: 'HDFCBANK',
    companyName: 'HDFC Bank',
    roce: 18.2,
    revenueCagr3y: 14.5,
    opm: 32.1,
    pe: 17.8,
    marketCap: 12_20_000,
  },
  {
    symbol: 'ICICIBANK',
    companyName: 'ICICI Bank',
    roce: 17.1,
    revenueCagr3y: 18.3,
    opm: 30.5,
    pe: 16.2,
    marketCap: 8_80_000,
  },
  {
    symbol: 'AXISBANK',
    companyName: 'Axis Bank',
    roce: 14.3,
    revenueCagr3y: 12.1,
    opm: 27.4,
    pe: 13.5,
    marketCap: 3_95_000,
  },
  {
    symbol: 'KOTAKBANK',
    companyName: 'Kotak Mahindra Bank',
    roce: 16.8,
    revenueCagr3y: 15.9,
    opm: 31.0,
    pe: 20.1,
    marketCap: 4_10_000,
  },
  {
    symbol: 'SBIN',
    companyName: 'State Bank of India',
    roce: 13.7,
    revenueCagr3y: 11.2,
    opm: 25.9,
    pe: 10.3,
    marketCap: 7_10_000,
  },
];

describe('SubIndustryLeaderboard', () => {
  it('renders all peer rows with company names and symbols', () => {
    render(
      <SubIndustryLeaderboard
        symbol="HDFCBANK"
        companyName="HDFC Bank"
        peers={PEERS}
      />
    );

    // All 5 company names must be present
    expect(screen.getByText('HDFC Bank')).toBeDefined();
    expect(screen.getByText('ICICI Bank')).toBeDefined();
    expect(screen.getByText('Axis Bank')).toBeDefined();
    expect(screen.getByText('Kotak Mahindra Bank')).toBeDefined();
    expect(screen.getByText('State Bank of India')).toBeDefined();

    // Symbols rendered
    expect(screen.getByText('ICICIBANK')).toBeDefined();
    expect(screen.getByText('AXISBANK')).toBeDefined();
  });

  it('highlights the focal company with aria-current', () => {
    render(
      <SubIndustryLeaderboard symbol="HDFCBANK" companyName="HDFC Bank" peers={PEERS} />
    );
    const rows = document.querySelectorAll('tr[aria-current="true"]');
    expect(rows.length).toBe(1);
  });

  it('renders taxonomy breadcrumb when symbol is found in taxonomy', () => {
    render(
      <SubIndustryLeaderboard symbol="HDFCBANK" companyName="HDFC Bank" peers={PEERS} />
    );
    // HDFCBANK → Financials › Banks › Large-Cap Banks
    expect(screen.getByText('Financials')).toBeDefined();
    expect(screen.getByText('Banks')).toBeDefined();
    expect(screen.getByText('Large-Cap Banks')).toBeDefined();
  });

  it('sorts by P/E ascending when the P/E column header is clicked', () => {
    render(
      <SubIndustryLeaderboard symbol="HDFCBANK" companyName="HDFC Bank" peers={PEERS} />
    );
    const peHeader = screen.getByText((text) => text.includes('P/E'));
    fireEvent.click(peHeader);

    const rows = document.querySelectorAll('tbody tr');
    // First row should be the company with the lowest P/E (SBIN: 10.3)
    expect(rows[0].textContent).toContain('SBIN');
  });

  it('sorts by ROCE descending by default', () => {
    render(
      <SubIndustryLeaderboard symbol="HDFCBANK" companyName="HDFC Bank" peers={PEERS} />
    );
    const rows = document.querySelectorAll('tbody tr');
    // Default sort is ROCE descending → HDFCBANK (18.2) first
    expect(rows[0].textContent).toContain('HDFCBANK');
  });

  it('renders empty-state message when no peers are provided', () => {
    render(
      <SubIndustryLeaderboard symbol="HDFCBANK" companyName="HDFC Bank" peers={[]} />
    );
    expect(screen.getByText(/No peer data available/)).toBeDefined();
  });

  it('renders column headers for all 5 metrics', () => {
    render(
      <SubIndustryLeaderboard symbol="HDFCBANK" companyName="HDFC Bank" peers={PEERS} />
    );
    expect(screen.getByText((t) => t.includes('ROCE'))).toBeDefined();
    expect(screen.getByText((t) => t.includes('Rev CAGR'))).toBeDefined();
    expect(screen.getByText((t) => t.includes('OPM'))).toBeDefined();
    expect(screen.getByText((t) => t.includes('P/E'))).toBeDefined();
    expect(screen.getByText((t) => t.includes('Mkt Cap'))).toBeDefined();
  });
});
