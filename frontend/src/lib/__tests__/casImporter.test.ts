import { describe, expect, it } from "vitest";
import {
  parseCasStatementText,
  convertTransactionsToLedgerCsv,
  resolveSymbolFromText,
  SAMPLE_CAMS_CDSL_STATEMENTS,
} from "../casImporter";

describe("casImporter Engine", () => {
  it("resolves ISIN codes to canonical equity and ETF tickers", () => {
    const rel = resolveSymbolFromText("INE002A01018 Reliance Industries");
    expect(rel.symbol).toBe("RELIANCE");
    expect(rel.asset_class).toBe("Equity");

    const tcs = resolveSymbolFromText("INE467B01029 Tata Consultancy Services");
    expect(tcs.symbol).toBe("TCS");
    expect(tcs.asset_class).toBe("Equity");

    const bees = resolveSymbolFromText("INF209K01165 Nippon India ETF Nifty BeES");
    expect(bees.symbol).toBe("NIFTYBEES");
    expect(bees.asset_class).toBe("ETF");
  });

  it("parses CDSL Demat CAS statement text and detects format", () => {
    const sample = SAMPLE_CAMS_CDSL_STATEMENTS.SAMPLE_CDSL_DEMAT.rawText;
    const result = parseCasStatementText(sample);

    expect(result.statement_type).toBe("CDSL_DEMAT");
    expect(result.statement_title).toContain("CDSL");
    expect(result.holdings.length).toBeGreaterThan(0);
    expect(result.transactions.length).toBeGreaterThan(0);
    expect(result.total_invested_value).toBeGreaterThan(0);

    const relianceTxn = result.transactions.find((t) => t.symbol === "RELIANCE");
    expect(relianceTxn).toBeDefined();
    expect(relianceTxn?.quantity).toBe(25);
    expect(relianceTxn?.price).toBe(2450);
  });

  it("parses Zerodha tradebook CSV exports accurately", () => {
    const sample = SAMPLE_CAMS_CDSL_STATEMENTS.SAMPLE_ZERODHA_TRADEBOOK.rawText;
    const result = parseCasStatementText(sample);

    expect(result.statement_type).toBe("ZERODHA_TRADEBOOK");
    expect(result.transactions.length).toBe(6);
    expect(result.transactions[0].symbol).toBe("RELIANCE");
    expect(result.transactions[0].quantity).toBe(20);
    expect(result.transactions[0].price).toBe(2400);
  });

  it("converts selected parsed transactions into standard ledger CSV string", () => {
    const sample = SAMPLE_CAMS_CDSL_STATEMENTS.SAMPLE_ZERODHA_TRADEBOOK.rawText;
    const result = parseCasStatementText(sample);

    // Unselect the second transaction
    result.transactions[1].selected = false;

    const csvOutput = convertTransactionsToLedgerCsv(result.transactions);
    expect(csvOutput).toContain("symbol,transaction_type,quantity,price,transaction_date,fees");
    expect(csvOutput).toContain("RELIANCE,buy,20,2400,2025-01-10,12.5");
    expect(csvOutput).not.toContain("TCS,buy,10,3400,2025-02-01,15");
  });
});
