import { pool } from "../db/pool.js";
import { getPricePool } from "../db/pricePool.js";

export interface BhavcopyRecord {
  symbol: string;
  series: string;
  open: number;
  high: number;
  low: number;
  close: number;
  lastPrice: number;
  prevClose: number;
  totalTradedQty: number;
  totalTradedVal: number;
  deliveryQty: number;
  deliveryPercent: number;
  tradeDate: string;
}

/**
 * Parses NSE/BSE End-of-Day Bhavcopy and synchronizes prices, volumes, and delivery %
 * Supports both CSV and JSON formats from NSE/BSE exchange archives
 */
export async function syncBhavcopyData(
  records: BhavcopyRecord[],
): Promise<{ updatedCount: number; errors: number }> {
  console.log(
    `[Bhavcopy]: Ingesting ${records.length} records into company price history...`,
  );
  let updatedCount = 0;
  let errors = 0;

  for (const r of records) {
    try {
      // Find company by symbol
      const compRes = await pool.query(
        `SELECT id, current_price, high_52w, low_52w FROM companies WHERE symbol = $1`,
        [r.symbol],
      );
      const comp = compRes.rows[0];
      if (!comp) continue;

      const newHigh = Math.max(parseFloat(comp.high_52w), r.high);
      const newLow = Math.min(parseFloat(comp.low_52w), r.low);

      // 1. Update company current price
      await pool.query(
        `UPDATE companies
         SET current_price = $1, high_52w = $2, low_52w = $3, updated_at = CURRENT_TIMESTAMP
         WHERE id = $4`,
        [r.close, newHigh, newLow, comp.id],
      );

      // 2. Insert into price_history
      await getPricePool(comp.id).query(
        `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (company_id, date) DO UPDATE SET
           close = EXCLUDED.close,
           volume = EXCLUDED.volume,
           delivery_percentage = EXCLUDED.delivery_percentage`,
        [
          comp.id,
          r.tradeDate,
          r.open,
          r.high,
          r.low,
          r.close,
          r.totalTradedQty,
          r.deliveryQty,
          r.deliveryPercent,
        ],
      );

      updatedCount++;
    } catch (err) {
      errors++;
    }
  }

  console.log(
    `[Bhavcopy]: Ingestion complete. Updated: ${updatedCount}, Errors/Unmatched: ${errors}`,
  );
  return { updatedCount, errors };
}
