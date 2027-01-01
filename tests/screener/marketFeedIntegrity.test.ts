import { describe, expect, it } from "vitest";
import {
  CsvJsonFeedAdapter,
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
