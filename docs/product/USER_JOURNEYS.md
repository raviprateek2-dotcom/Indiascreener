# User Journeys: Indiscreener

## 1. The Primary Golden Journey (Deep Stock Due Diligence)

```mermaid
sequenceDiagram
    autonumber
    actor Investor as Serious Investor
    participant Search as Universal Command Palette (⌘K)
    participant Dossier as Stock Detail Dossier
    participant Verdict as Executive Verdict Card
    participant DCF as Interactive DCF Studio
    participant Excel as 1-Click Excel Model
    
    Investor->>Search: Types 'TCS' or presses ⌘K
    Search-->>Investor: Sub-50ms instant stock match with logo & sector
    Investor->>Dossier: Clicks TCS
    Dossier->>Verdict: Renders 4-Pillar Executive Verdict (< 2.5s)
    Verdict-->>Investor: Instantly absorbs Capital Efficiency, Forensic Health, Valuation, Stake
    Investor->>DCF: Inspects Fair Value & clicks 2D Sensitivity Matrix cell
    DCF-->>Investor: Sliders snap, showing conservative vs optimistic upside
    Investor->>Excel: Clicks 'Download 10Y Excel Financial Model'
    Excel-->>Investor: Generates 5-sheet deduplicated institutional workbook
```

---

## 2. The Secondary Golden Journey (High-Conviction Fundamental Screening)

```mermaid
sequenceDiagram
    autonumber
    actor Investor as Serious Investor
    participant Screener as Fundamental Screener Studio
    participant Toolbar as Screener Toolbar
    participant Density as Density Toggle (Compact/Comfortable)
    participant Table as Screener Table
    
    Investor->>Screener: Opens /screener or selects 'High ROCE Compounders' preset
    Screener->>Toolbar: Customizes columns (P/B, Div Yield, Promoter %)
    Investor->>Density: Toggles 'Compact' mode for institutional scanning
    Density-->>Table: Reduces row padding to py-2 px-3 with high data density
    Investor->>Table: Sorts by ROCE descending & clicks company to deep dive
```

---

## 3. The Tertiary Golden Journey (Multi-Company Peer Valuation Spread)

```mermaid
sequenceDiagram
    autonumber
    actor Investor as Serious Investor
    participant Compare as Compare Studio (/compare)
    participant Spread as Valuation Spread Studio
    participant Median as Dynamic Peer Group Median
    
    Investor->>Compare: Compares TCS, INFY, WIPRO
    Compare->>Spread: Renders 6 valuation multiple tabs (P/E, P/B, ROCE, ROE, D/E, M-Cap)
    Spread->>Median: Computes basket median (e.g. ₹6.50L Cr M-Cap, 24.0x P/E)
    Median-->>Investor: Renders deviation badges (+18.8% vs Median, -16.7% vs Median)
```
