import { readFileSync } from "node:fs";

const marketClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export type MarketSession = "TRADING" | "NON_TRADING" | "UNKNOWN";

type HolidayCalendar = { dates: Set<string>; years: Set<string> };
let holidays: HolidayCalendar | undefined;

function parseIsoDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const parsed = new Date(iso + "T12:00:00Z");
  return Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === iso
    ? parsed
    : null;
}

function knownHolidayDates(): HolidayCalendar {
  if (!holidays) {
    const rows = readFileSync(
      new URL("../../../data/fixtures/holidays.csv", import.meta.url),
      "utf8",
    ).split(/\r?\n/);
    if (rows[0]?.trim() !== "date,exchange,holiday_name")
      throw new Error("Invalid exchange holiday calendar");
    const dates = new Set<string>();
    for (const row of rows.slice(1)) {
      if (!row.trim()) continue;
      const iso = row.match(/^\s*"?(\d{4}-\d{2}-\d{2})"?(?:,|$)/)?.[1];
      if (!iso || !parseIsoDate(iso))
        throw new Error("Invalid exchange holiday date");
      dates.add(iso);
    }
    if (dates.size === 0) throw new Error("Exchange holiday calendar is empty");
    holidays = {
      dates,
      years: new Set([...dates].map((iso) => iso.slice(0, 4))),
    };
  }
  return holidays;
}

export function indiaMarketClock(now = new Date()) {
  const parts = Object.fromEntries(
    marketClock.formatToParts(now).map((part) => [part.type, part.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  return { date, minutes, weekday: parts.weekday };
}

export function marketSessionStatus(isoDate: string): MarketSession {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return "UNKNOWN";
  if (parsed.getUTCDay() === 0 || parsed.getUTCDay() === 6)
    return "NON_TRADING";
  try {
    const calendar = knownHolidayDates();
    if (!calendar.years.has(isoDate.slice(0, 4))) return "UNKNOWN";
    return calendar.dates.has(isoDate) ? "NON_TRADING" : "TRADING";
  } catch {
    // Missing, empty or malformed calendars are not proof of an open exchange.
    return "UNKNOWN";
  }
}
