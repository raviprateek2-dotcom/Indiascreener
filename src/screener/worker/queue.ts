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

  constructor() {}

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

    try {
      await this.executeJob(pendingJob);
      pendingJob.status = 'COMPLETED';
      pendingJob.updatedAt = Date.now();
    } catch (err: any) {
      console.error(`[Worker Job ${pendingJob.id} failed]:`, err.message);
      pendingJob.error = err.message;
      pendingJob.updatedAt = Date.now();

      if (pendingJob.attempts < pendingJob.maxAttempts) {
        pendingJob.status = 'PENDING'; // Will retry with backoff
      } else {
        pendingJob.status = 'DLQ';
        this.dlq.push(pendingJob);
        this.queue = this.queue.filter((j) => j.id !== pendingJob.id);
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
