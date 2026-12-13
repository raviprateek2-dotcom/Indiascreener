import { readFileSync } from 'node:fs';

const marketClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', weekday: 'short', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

let holidays: Set<string> | undefined;

function knownHolidayDates(): Set<string> {
  if (!holidays) {
    const rows = readFileSync(new URL('../../../data/fixtures/holidays.csv', import.meta.url), 'utf8').split(/\r?\n/);
    holidays = new Set(rows.slice(1).map((row) => row.match(/^\s*"?(\d{4}-\d{2}-\d{2})"?(?:,|$)/)?.[1])
      .filter((date): date is string => date !== undefined));
  }
  return holidays;
}

export function indiaMarketClock(now = new Date()) {
  const parts = Object.fromEntries(marketClock.formatToParts(now).map((part) => [part.type, part.value]));
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  return { date, minutes, weekday: parts.weekday };
}

export function isKnownNonTradingDay(date: string, weekday: string | undefined): boolean {
  return weekday === 'Sat' || weekday === 'Sun' || knownHolidayDates().has(date);
}
