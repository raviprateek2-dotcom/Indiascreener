import express from "express";
import type { Request, Response, NextFunction } from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import {
  correlationIdMiddleware,
  observabilityMiddleware,
  sebiComplianceMiddleware,
  securityHeadersMiddleware,
  authMiddleware,
  rateLimiter,
} from "./middleware.js";
import { companiesRouter } from "./routes/companies.js";
import { searchResearchRouter } from "./routes/searchResearch.js";
import { screenerRouter } from "./routes/screener.js";
import { watchlistsRouter } from "./routes/watchlists.js";
import { feedRouter } from "./routes/feed.js";
import { exportRouter } from "./routes/export.js";
import { authRouter } from "./routes/auth.js";
import { dpdpRouter } from "./routes/dpdp.js";
import { systemRouter } from "./routes/system.js";
import { forumRouter } from "./routes/forum.js";
import { billingRouter } from "./routes/billing.js";
import { mcpRouter } from "./routes/mcp.js";
import { mcpTokensRouter } from "./routes/mcpTokens.js";
import { mcpOAuthLinksRouter } from "./routes/mcpOAuthLinks.js";
import { requireMcpToken } from "./mcpAuthentication.js";
import { mountPreviewMcpOAuth } from "./mcpOAuth.js";
import { pool } from "../db/pool.js";
import { logStructuredJson } from "./middleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_PROD_ORIGINS = ["https://indiscreener.vercel.app"];
const DEFAULT_DEV_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
];

export function resolveAllowedOrigins(
  raw = process.env.CORS_ORIGIN,
  nodeEnv = process.env.NODE_ENV,
): Set<string> {
  const parsed = (raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== "*");
  if (parsed.length > 0) {
    return new Set(parsed);
  }
  return new Set(
    nodeEnv === "production" ? DEFAULT_PROD_ORIGINS : DEFAULT_DEV_ORIGINS,
  );
}

export function createApp() {
  const app = express();

  // Strict CORS allowlist (never reflect arbitrary Origin or '*' with credentials)
  const allowedOrigins = resolveAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, false);
        return callback(null, allowedOrigins.has(origin));
      },
      credentials: true,
    }),
  );

  // Custom enterprise middleware
  app.use(correlationIdMiddleware);
  app.use(observabilityMiddleware);
  app.use(securityHeadersMiddleware);
  app.use(sebiComplianceMiddleware);
  const mcpOAuth = mountPreviewMcpOAuth(app);
  app.use(
    "/mcp",
    rateLimiter(200),
    requireMcpToken(mcpOAuth),
    express.json({ limit: "2mb" }),
    mcpRouter,
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(authMiddleware);
  app.use(rateLimiter(200));

  // Mount Observability Routes
  app.use("/", systemRouter);

  // Mount API V1 Routes (+ /api/screener alias)
  app.use("/api/v1/companies", companiesRouter);
  app.use("/api/screener/companies", companiesRouter);
  app.use("/api/v1/screener", screenerRouter);
  app.use("/api/v1/research-ai", searchResearchRouter);
  app.use("/api/v1/watchlists", watchlistsRouter);
  app.use("/api/v1/feed", feedRouter);
  app.use("/api/v1/export", exportRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/user/mcp-tokens", mcpTokensRouter);
  app.use("/api/v1/user/mcp-oauth", mcpOAuthLinksRouter);
  app.use("/api/v1/user", dpdpRouter);
  app.use("/api/v1/forum", forumRouter);
  app.use("/api/v1/billing", billingRouter);

  // Static Frontend Client Serving
  const clientDir = path.join(__dirname, "../client");
  app.use(express.static(clientDir));

  // Living Style Guide (/design)
  app.get("/design", (_req: Request, res: Response) => {
    return res.sendFile(path.join(clientDir, "design.html"));
  });

  // Global Error Handler
  app.use(
    (
      err: Error & { status?: number },
      req: Request,
      res: Response,
      _next: NextFunction,
    ) => {
      const correlationId = req.correlationId || "unknown";
      console.error(`[Unhandled Error] [${correlationId}]:`, err.message);
      res.status(err.status || 500).json({
        error: err.message || "Internal Server Error",
        correlationId,
        timestamp: new Date().toISOString(),
      });
    },
  );

  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = parseInt(process.env.PORT || "8000", 10);
  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`[Indiscreener Server] running on http://localhost:${port}`);
    console.log(`[SEBI Compliance Header]: Enabled`);
  });

  const gracefulShutdown = (signal: string) => {
    logStructuredJson("info", "server_shutdown_initiated", { signal });
    server.close(async () => {
      try {
        await pool.end();
      } finally {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
}
