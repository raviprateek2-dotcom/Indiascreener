import { describe, expect, it, vi } from "vitest";
import {
  CsvJsonFeedAdapter,
  NseBhavcopyAdapter,
  parseUdiffBhavcopyCsv,
} from "../../src/screener/ingestion/marketAdapter.js";

const header =
  "TckrSymb,SctySrs,OpnPric,HghPric,LwPric,ClsPric,PrvsClsgPric,TtlTradgVol,TradDt";
const row = "TCS,EQ,100,110,90,105,99,1234,2026-12-24";
const wanted = new Set(["TCS"]);
const series = new Set(["EQ"]);
const exact = {
  symbol: "TCS",
  priceDeltaPercent: 1,
  volume: 1234,
  deliveryPercent: 0,
  tradeDate: "2026-12-24",
  exactOpen: 100,
  exactHigh: 110,
  exactLow: 90,
  exactClose: 105,
};

describe("F01/F02/F21: fail-closed provider candles", () => {
  it("preserves actual provider OHLC, volume and trading date", () => {
    expect(
      parseUdiffBhavcopyCsv(header + "\n" + row, wanted, series),
    ).toMatchObject([
      {
        symbol: "TCS",
        exactOpen: 100,
        exactHigh: 110,
        exactLow: 90,
        exactClose: 105,
        volume: 1234,
        tradeDate: "2026-12-24",
      },
    ]);
    expect(CsvJsonFeedAdapter.validateTick(exact)).toEqual(exact);
  });
  it.each(["OpnPric", "HghPric", "LwPric", "TradDt", "TtlTradgVol", "SctySrs"])(
    "rejects an archive missing %s",
    (column) => {
      expect(() =>
        parseUdiffBhavcopyCsv(
          header.replace(column, "Unexpected"),
          wanted,
          series,
        ),
      ).toThrow(column);
    },
  );
  it.each([
    "TCS,EQ,100,,90,105,99,1234,2026-12-24",
    "TCS,EQ,100,101,90,105,99,1234,2026-12-24",
    "TCS,EQ,100,110,106,105,99,1234,2026-12-24",
    "TCS,EQ,100,110,90,105,99,,2026-12-24",
    "TCS,EQ,100,110,90,105,99,123.5,2026-12-24",
    "TCS,EQ,100,110abc,90,105,99,1234,2026-12-24",
    "TCS,EQ,100,110,90,105,99,1234,",
  ])("excludes incomplete or invalid row: %s", (invalid) => {
    expect(
      parseUdiffBhavcopyCsv(header + "\n" + invalid, wanted, series),
    ).toEqual([]);
  });
  it.each([
    { exactHigh: null },
    { exactOpen: "" },
    { exactLow: 106 },
    { volume: null },
    { volume: 1.5 },
    { tradeDate: undefined },
  ])("rejects licensed HTTP/JSON data with invalid fields: %j", (patch) => {
    expect(() =>
      CsvJsonFeedAdapter.validateTick({ ...exact, ...patch }),
    ).toThrow();
  });
});

describe("exact-session NSE/BSE archives and source provenance", () => {
  const context = {
    sessionDate: "2026-12-24",
    identities: new Map([
      ["TCS", "INE467B01029"],
      ["INFY", "INE009A01021"],
    ]),
  };
  const liveHeader = header + ",ISIN,FinInstrmNm";
  const nseRow = row + ',INE467B01029,"Tata, Consultancy"';
  const bseRow =
    'INFY,EQ,200,210,190,205,200,1235,2026-12-24,INE009A01021,"Infosys"';

  function zipFixture(csv: string) {
    const name = Buffer.from("prices.csv");
    const content = Buffer.from(csv);
    const local = Buffer.alloc(30);
    const central = Buffer.alloc(46);
    const end = Buffer.alloc(22);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(name.length, 26);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt32LE(content.length, 20);
    central.writeUInt32LE(content.length, 24);
    central.writeUInt16LE(name.length, 28);
    end.writeUInt32LE(0x06054b50);
    end.writeUInt32LE(local.length + name.length + content.length, 16);
    return new Uint8Array(
      Buffer.concat([local, name, content, central, name, end]),
    );
  }

  it("parses quoted CSV safely and excludes wrong date/ISIN/precision", () => {
    const scoped = { ...context, exchangeSource: "NSE_BHAVCOPY" as const };
    expect(
      parseUdiffBhavcopyCsv(liveHeader + "\n" + nseRow, wanted, series, scoped),
    ).toMatchObject([
      {
        symbol: "TCS",
        isin: "INE467B01029",
        exchangeSource: "NSE_BHAVCOPY",
        tradeDate: context.sessionDate,
        exactOpen: 100,
      },
    ]);
    for (const malformed of [
      nseRow.replace("2026-12-24", "2026-12-23"),
      nseRow.replace("INE467B01029", "INE009A01021"),
      nseRow.replace(",100,", ",100.001,"),
    ]) {
      expect(
        parseUdiffBhavcopyCsv(
          liveHeader + "\n" + malformed,
          wanted,
          series,
          scoped,
        ),
      ).toEqual([]);
    }
    expect(() =>
      parseUdiffBhavcopyCsv(
        liveHeader + "\n" + nseRow.slice(0, -1),
        wanted,
        series,
        scoped,
      ),
    ).toThrow(/quote/i);
    expect(() =>
      parseUdiffBhavcopyCsv(header + "\n" + row, wanted, series, scoped),
    ).toThrow(/ISIN/);
  });

  it("keeps NSE and BSE source identity separate, never fetches an earlier session", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(zipFixture(liveHeader + "\n" + nseRow)),
      )
      .mockResolvedValueOnce(new Response(liveHeader + "\n" + bseRow));
    vi.stubGlobal("fetch", fetch);
    try {
      const result = await new NseBhavcopyAdapter().fetchDailyBatch(
        ["TCS", "INFY"],
        context,
      );
      expect(result.failedFeeds).toEqual([]);
      expect(
        result.ticks.map((tick) => [tick.symbol, tick.exchangeSource]),
      ).toEqual([
        ["TCS", "NSE_BHAVCOPY"],
        ["INFY", "BSE_BHAVCOPY"],
      ]);
      expect(fetch).toHaveBeenCalledTimes(2);
      for (const [url] of fetch.mock.calls) expect(url).toContain("20261224");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("attempts BSE independently after NSE rejection and preserves the failure reason", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 403 }))
      .mockResolvedValueOnce(new Response(liveHeader + "\n" + bseRow));
    vi.stubGlobal("fetch", fetch);
    try {
      const result = await new NseBhavcopyAdapter().fetchDailyBatch(
        ["TCS", "INFY"],
        context,
      );
      expect(result.failedFeeds).toEqual(["nse_equities"]);
      expect(result.ticks).toMatchObject([
        { symbol: "INFY", exchangeSource: "BSE_BHAVCOPY" },
      ]);
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
