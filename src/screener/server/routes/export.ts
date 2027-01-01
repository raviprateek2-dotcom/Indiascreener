import { Router } from "express";
import type { Request, Response } from "express";
import { jobQueue } from "../../worker/queue.js";
import { generateMultiTabExcelModel } from "../../worker/excelModel.js";
import { requireTier, logAuditEvent } from "../middleware.js";
import fs from "fs";
import os from "os";

export const exportRouter = Router();

// Direct synchronous 5-tab Excel Financial Model download (serverless-safe)
exportRouter.get(
  "/company-excel/:symbol",
  async (req: Request, res: Response) => {
    const sym = String(req.params.symbol || "")
      .trim()
      .toUpperCase();
    if (!sym)
      return res.status(400).json({ error: "Company symbol is required." });
    try {
      const filePath = await generateMultiTabExcelModel(sym, os.tmpdir());
      const buf = fs.readFileSync(filePath);
      fs.unlink(filePath, () => {});
      res.setHeader("Content-Type", "application/vnd.ms-excel");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${sym}_financial_model.xls"`,
      );
      return res.send(buf);
    } catch (err) {
      return res.status(404).json({
        error: err instanceof Error ? err.message : "Unable to generate model",
      });
    }
  },
);

// Trigger asynchronous CSV export (Background Worker)
exportRouter.post("/company-csv", async (req: Request, res: Response) => {
  const { symbol } = req.body;
  if (!symbol) {
    return res.status(400).json({ error: "Company symbol is required." });
  }

  const job = jobQueue.enqueue("EXPORT_CSV", {
    companySymbol: symbol.toUpperCase(),
  });

  const userId = req.user?.id || null;
  await logAuditEvent(userId, "REQUEST_CSV_EXPORT", "export_job", job.id, req, {
    symbol,
  });

  return res.status(202).json({
    message:
      "Export job accepted and processing asynchronously in background worker.",
    jobId: job.id,
    statusUrl: `/api/v1/export/status/${job.id}`,
  });
});

// Check status of background export job
exportRouter.get("/status/:jobId", (req: Request, res: Response) => {
  const jobId = req.params.jobId as string;
  const job = jobQueue.getJob(jobId);
  if (!job) {
    return res.status(404).json({ error: "Export job not found or expired." });
  }

  return res.json({
    id: job.id,
    type: job.type,
    status: job.status,
    attempts: job.attempts,
    createdAt: new Date(job.createdAt).toISOString(),
    downloadUrl:
      job.status === "COMPLETED" ? `/api/v1/export/download/${job.id}` : null,
  });
});

// Download finished export
exportRouter.get("/download/:jobId", (req: Request, res: Response) => {
  const jobId = req.params.jobId as string;
  const job = jobQueue.getJob(jobId);
  if (!job || job.status !== "COMPLETED" || !job.data.exportedFilePath) {
    return res
      .status(404)
      .json({ error: "Export file not ready or not found." });
  }

  const filePath = job.data.exportedFilePath;
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "File was removed." });
  }

  const isExcel = filePath.endsWith(".xls") || filePath.endsWith(".xlsx");
  const contentType = isExcel ? "application/vnd.ms-excel" : "text/csv";
  const filename = isExcel
    ? `${job.data.companySymbol}_institutional_model.xls`
    : `${job.data.companySymbol}_financials.csv`;

  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.sendFile(filePath);
});

// Trigger asynchronous Multi-Tab Excel Financial Model export
exportRouter.post("/financial-model", async (req: Request, res: Response) => {
  const { symbol } = req.body;
  if (!symbol) {
    return res.status(400).json({ error: "Company symbol is required." });
  }

  const job = jobQueue.enqueue("EXPORT_EXCEL_MODEL", {
    companySymbol: symbol.toUpperCase(),
  });

  const userId = req.user?.id || null;
  await logAuditEvent(
    userId,
    "REQUEST_EXCEL_MODEL_EXPORT",
    "export_job",
    job.id,
    req,
    { symbol },
  );

  return res.status(202).json({
    message: "Institutional 5-Tab Excel financial model queued for processing.",
    jobId: job.id,
    statusUrl: `/api/v1/export/status/${job.id}`,
  });
});

// Premium only: bulk institutional Excel financial model export
exportRouter.post(
  "/institutional-model",
  requireTier("PREMIUM"),
  async (req: Request, res: Response) => {
    const { symbol } = req.body;
    if (!symbol) {
      return res.status(400).json({ error: "Company symbol is required." });
    }

    const job = jobQueue.enqueue("EXPORT_EXCEL_MODEL", {
      companySymbol: symbol.toUpperCase(),
    });

    return res.status(202).json({
      message: "Premium Institutional 10-Year Excel Model generator triggered.",
      jobId: job.id,
      tier: "PREMIUM",
      statusUrl: `/api/v1/export/status/${job.id}`,
    });
  },
);
