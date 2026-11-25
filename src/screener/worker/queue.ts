import { pool, refreshMaterializedView } from '../db/pool.js';
import { compileFormulaToSQL } from '../formula/compiler.js';
import { generateMultiTabExcelModel } from './excelModel.js';
import fs from 'fs';
import path from 'path';

export interface Job<T = any> {
  id: string;
  type: 'EXPORT_CSV' | 'EXPORT_EXCEL_MODEL' | 'EVALUATE_SCREEN_ALERTS' | 'SYNC_INGESTION';
  data: T;
  attempts: number;
  maxAttempts: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'DLQ';
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export class PersistentJobQueue {
  private queue: Job[] = [];
  private dlq: Job[] = [];
  private isProcessing = false;
  private tableReady = false;

  constructor() {}

  private async ensureJobsTable(): Promise<void> {
    if (this.tableReady) return;
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS background_jobs (
          id VARCHAR(100) PRIMARY KEY,
          type VARCHAR(50) NOT NULL,
          payload JSONB NOT NULL DEFAULT '{}'::jsonb,
          attempts INT NOT NULL DEFAULT 0,
          max_attempts INT NOT NULL DEFAULT 3,
          status VARCHAR(20) NOT NULL,
          error TEXT,
          created_at BIGINT NOT NULL,
          updated_at BIGINT NOT NULL
        );
      `);
      this.tableReady = true;
    } catch {
      // Non-fatal fallback to in-memory tracking when DB is offline
    }
  }

  private async persistJob(job: Job, insertOnly = false): Promise<void> {
    try {
      await this.ensureJobsTable();
      const sql = insertOnly
        ? `INSERT INTO background_jobs (id, type, payload, attempts, max_attempts, status, error, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (id) DO NOTHING`
        : `INSERT INTO background_jobs (id, type, payload, attempts, max_attempts, status, error, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (id) DO UPDATE SET
             payload = EXCLUDED.payload,
             attempts = EXCLUDED.attempts,
             status = EXCLUDED.status,
             error = EXCLUDED.error,
             updated_at = EXCLUDED.updated_at`;
      await pool.query(sql, [
        job.id,
        job.type,
        JSON.stringify(job.data || {}),
        job.attempts,
        job.maxAttempts,
        job.status,
        job.error || null,
        job.createdAt,
        job.updatedAt,
      ]);
    } catch {
      // Non-fatal fallback
    }
  }

  enqueue<T>(type: Job['type'], data: T, maxAttempts = 3): Job<T> {
    const job: Job<T> = {
      id: `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      type,
      data,
      attempts: 0,
      maxAttempts,
      status: 'PENDING',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    this.queue.push(job);
    void this.persistJob(job, true);
    this.processNext();
    return job;
  }

  getJob(id: string): Job | undefined {
    return this.queue.find((j) => j.id === id) || this.dlq.find((j) => j.id === id);
  }

  getDLQ(): Job[] {
    return [...this.dlq];
  }

  getStats(): { pending: number; processing: number; completed: number; dlq: number } {
    return {
      pending: this.queue.filter((j) => j.status === 'PENDING').length,
      processing: this.queue.filter((j) => j.status === 'PROCESSING').length,
      completed: this.queue.filter((j) => j.status === 'COMPLETED').length,
      dlq: this.dlq.length,
    };
  }

  private async processNext(): Promise<void> {
    if (this.isProcessing) return;
    const pendingJob = this.queue.find((j) => j.status === 'PENDING');
    if (!pendingJob) return;

    this.isProcessing = true;
    pendingJob.status = 'PROCESSING';
    pendingJob.attempts++;
    pendingJob.updatedAt = Date.now();
    await this.persistJob(pendingJob);

    try {
      await this.executeJob(pendingJob);
      pendingJob.status = 'COMPLETED';
      pendingJob.updatedAt = Date.now();
      await this.persistJob(pendingJob);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[Worker Job ${pendingJob.id} failed]:`, msg);
      pendingJob.error = msg;
      pendingJob.updatedAt = Date.now();

      if (pendingJob.attempts < pendingJob.maxAttempts) {
        pendingJob.status = 'PENDING'; // Will retry with backoff
        await this.persistJob(pendingJob);
      } else {
        pendingJob.status = 'DLQ';
        this.dlq.push(pendingJob);
        this.queue = this.queue.filter((j) => j.id !== pendingJob.id);
        await this.persistJob(pendingJob);
        console.warn(`[Worker DLQ Alert]: Job ${pendingJob.id} moved to Dead-Letter Queue.`);
      }
    } finally {
      this.isProcessing = false;
      if (this.queue.some((j) => j.status === 'PENDING')) {
        setTimeout(() => this.processNext(), 200);
      }
    }
  }

  private async executeJob(job: Job): Promise<void> {
    switch (job.type) {
      case 'EXPORT_CSV': {
        const { companySymbol, outputDir } = job.data;
        const res = await pool.query(
          `SELECT period_name, sales, operating_profit, opm_percent, net_profit, eps
           FROM financial_statements fs
           JOIN companies c ON c.id = fs.company_id
           WHERE c.symbol = $1 AND fs.statement_type = 'annual'
           ORDER BY fs.period_end ASC`,
          [companySymbol]
        );

        let csv = 'Period,Sales (Cr),Operating Profit (Cr),OPM (%),Net Profit (Cr),EPS (Rs)\n';
        for (const row of res.rows) {
          csv += `${row.period_name},${row.sales},${row.operating_profit},${row.opm_percent},${row.net_profit},${row.eps}\n`;
        }

        const outDir = outputDir || path.join(process.cwd(), '.cache');
        if (!fs.existsSync(outDir)) {
          fs.mkdirSync(outDir, { recursive: true });
        }
        const filePath = path.join(outDir, `${companySymbol}_financials.csv`);
        fs.writeFileSync(filePath, csv);
        job.data.exportedFilePath = filePath;
        break;
      }

      case 'EXPORT_EXCEL_MODEL': {
        const { companySymbol, outputDir } = job.data;
        const filePath = await generateMultiTabExcelModel(companySymbol, outputDir);
        job.data.exportedFilePath = filePath;
        break;
      }

      case 'EVALUATE_SCREEN_ALERTS': {
        const screens = await pool.query(
          `SELECT id, user_id, name, formula FROM saved_screens WHERE alerts_enabled = TRUE`
        );
        for (const s of screens.rows) {
          try {
            const compiled = compileFormulaToSQL(s.formula, { limit: 50 });
            const result = await pool.query(compiled.sql, compiled.params);
            for (const row of result.rows) {
              await pool.query(
                `INSERT INTO screen_alerts (saved_screen_id, user_id, company_id, alert_type, details)
                 VALUES ($1, $2, $3, 'NEW_ENTRY', $4)
                 ON CONFLICT DO NOTHING`,
                [s.id, s.user_id, row.company_id, JSON.stringify({ symbol: row.symbol, price: row.current_price })]
              );
            }
          } catch (e: any) {
            console.error(`Error evaluating screen ${s.id}:`, e.message);
          }
        }
        break;
      }

      case 'SYNC_INGESTION': {
        await refreshMaterializedView();
        break;
      }
    }
  }
}

export const jobQueue = new PersistentJobQueue();
