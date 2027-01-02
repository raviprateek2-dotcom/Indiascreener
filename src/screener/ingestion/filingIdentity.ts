import { pool } from "../db/pool.js";

export const NSE_ANNOUNCEMENTS_PORTAL =
  "https://www.nseindia.com/companies-listing/corporate-filings-announcements";

type ExchangeFiling = {
  companyId: number;
  category: string;
  title: string;
  date: string;
  url: string;
  sizeMb: number | null;
};

/** V16's unique indexes arbitrate concurrent inserts in PostgreSQL itself. */
export async function insertExchangeFiling(
  filing: ExchangeFiling,
): Promise<number> {
  // Generic list pages are not specific attachments. Retain different
  // reported titles on the same day, without inventing an attachment ID.
  const conflictTarget =
    filing.url === NSE_ANNOUNCEMENTS_PORTAL
      ? `(company_id, date, title) WHERE url = '${NSE_ANNOUNCEMENTS_PORTAL}'`
      : `(company_id, date, url) WHERE url <> '${NSE_ANNOUNCEMENTS_PORTAL}'`;
  const result = await pool.query(
    `INSERT INTO documents_and_filings
       (company_id, category, title, date, url, file_size_mb, source, as_of)
     VALUES ($1, $2, $3, $4::date, $5, $6, 'EXCHANGE_FILINGS', $4::date)
     ON CONFLICT ${conflictTarget} DO NOTHING`,
    [
      filing.companyId,
      filing.category,
      filing.title,
      filing.date,
      filing.url,
      filing.sizeMb,
    ],
  );
  return result.rowCount ?? 0;
}
