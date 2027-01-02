import { Router } from "express";
import { z } from "zod";
import { pool } from "../../db/pool.js";
import { cache } from "../../cache/redis.js";
import { mcpPeriods } from "../../domain/mcpPolicy.js";
import {
  collectResearchFacts,
  getResearchModelCatalog,
  ResearchModelHttpError,
  ResearchModelOutputError,
  ResearchTarget,
  resolveResearchModel,
  selectResearchFacts,
} from "../../application/searchResearch.js";
import {
  AskResearchInput,
  getResearchThread,
  runConversationalResearch,
  saveActiveResearchThread,
} from "../../application/researchChat.js";
import { logStructuredJson } from "../middleware.js";
import {
  aiPlanLimits,
  chargeScript,
  readUsageScript,
  parseUsageCounters,
  releaseResearchReservation,
} from "../../application/researchQuota.js";

const Analyze = z.object({
  target: ResearchTarget,
  model: z.string().min(1).max(120),
  requestId: z.uuid(),
});
export const searchResearchRouter = Router();

searchResearchRouter.get("/models", (_req, res) => {
  const catalog = getResearchModelCatalog();
  const plans = [aiPlanLimits("FREE"), aiPlanLimits("PRO")].map((limits) => ({
    plan: limits.plan,
    daily: limits.dailyLimit,
    monthly: limits.monthlyLimit,
    premiumMonthly: limits.premiumMonthlyLimit,
    modelIds: catalog.catalog
      .filter(
        (m) => m.id !== "auto" && (limits.isPaid || m.tierClass === "standard"),
      )
      .map((m) => m.id),
  }));
  res.set("Cache-Control", "no-store").json({ ...catalog, plans });
});

searchResearchRouter.get("/usage", async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.authMethod !== "session" || !req.user)
    return res.status(401).json({ error: "Sign in to inspect AI usage." });
  try {
    const { rows } = await pool.query<{ tier: string }>(
      "SELECT tier FROM users WHERE id = $1",
      [req.user.id],
    );
    const user = rows[0];
    if (!user)
      return res.status(401).json({ error: "Sign in to inspect AI usage." });
    const limits = aiPlanLimits(user.tier);
    const period = mcpPeriods(Date.now());
    const prefix = "search-ai:quota:{user:" + req.user.id + "}:";
    const raw = (await cache.runQuotaScript(
      readUsageScript,
      [
        prefix + period.day,
        prefix + "m:" + period.month,
        prefix + "pm:" + period.month,
      ],
      [],
    )) as [number, number, number];
    const counters = parseUsageCounters(raw);
    if (!counters) throw new Error("Invalid usage counters");
    const [dailyUsed, monthlyUsed, premiumUsed] = counters;
    return res.json({
      plan: limits.plan,
      limits: {
        daily: limits.dailyLimit,
        monthly: limits.monthlyLimit,
        premiumMonthly: limits.premiumMonthlyLimit,
      },
      used: {
        daily: dailyUsed,
        monthly: monthlyUsed,
        premiumMonthly: premiumUsed,
      },
      remaining: {
        daily: Math.max(0, limits.dailyLimit - dailyUsed),
        monthly: Math.max(0, limits.monthlyLimit - monthlyUsed),
        premiumMonthly: Math.max(0, limits.premiumMonthlyLimit - premiumUsed),
      },
      resetsAt: {
        daily: new Date(period.nextDay).toISOString(),
        monthly: new Date(period.nextMonth).toISOString(),
      },
      cancellationPolicy:
        "Requests that fail before delivering a cited answer or are canceled before completion are eligible for release. A release is confirmed only when quota storage acknowledges it.",
    });
  } catch {
    return res
      .status(503)
      .json({ error: "Usage counters are temporarily unavailable." });
  }
});

searchResearchRouter.post("/analyze", async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.authMethod !== "session" || !req.user)
    return res.status(401).json({ error: "Sign in for AI research." });
  const parsed = Analyze.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: "Select a valid model and a company or screen." });
  const { target, model: requestedModel, requestId } = parsed.data;

  try {
    const { rows } = await pool.query<{ tier: string }>(
      "SELECT tier FROM users WHERE id = $1",
      [req.user.id],
    );
    const user = rows[0];
    if (!user)
      return res.status(401).json({ error: "Sign in for AI research." });
    const limits = aiPlanLimits(user.tier);
    const resolved = resolveResearchModel(requestedModel, limits.isPaid);
    if (!resolved.resolved) {
      return res.status(resolved.error?.status ?? 503).json({
        error: resolved.error?.message ?? "That research model is unavailable.",
      });
    }
    const modelMeta = resolved.resolved;
    const isPrem = modelMeta.tierClass === "premium";

    const facts = await collectResearchFacts(target);
    if (!facts.length)
      return res.status(422).json({
        error: "This company or screen has no usable public evidence.",
      });
    const period = mcpPeriods(Date.now());
    const prefix = "search-ai:quota:{user:" + req.user.id + "}:";
    const dayKey = prefix + period.day;
    const monthKey = prefix + "m:" + period.month;
    const premKey = prefix + "pm:" + period.month;
    const reservationKeys = [
      dayKey,
      monthKey,
      premKey,
      prefix + "request:" + requestId,
    ];
    const charge = await cache.runQuotaScript(chargeScript, reservationKeys, [
      limits.dailyLimit,
      limits.monthlyLimit,
      limits.premiumMonthlyLimit,
      isPrem ? "1" : "0",
      period.nextDay,
      period.nextMonth,
    ]);
    if (charge === -2)
      return res
        .status(409)
        .json({ error: "That analysis request was already submitted." });
    if (charge === -1)
      return res.status(429).json({
        error: `Daily AI limit (${limits.dailyLimit}/${limits.dailyLimit}) reached.`,
        limitType: "daily",
        resetsAt: new Date(period.nextDay).toISOString(),
      });
    if (charge === -3)
      return res.status(429).json({
        error: `Monthly AI limit (${limits.monthlyLimit}/${limits.monthlyLimit}) reached.`,
        limitType: "monthly",
        resetsAt: new Date(period.nextMonth).toISOString(),
      });
    if (charge === -4)
      return res.status(429).json({
        error: `Monthly premium model cap (${limits.premiumMonthlyLimit}/${limits.premiumMonthlyLimit}) reached.`,
        limitType: "premium_monthly",
        resetsAt: new Date(period.nextMonth).toISOString(),
      });
    const charged = parseUsageCounters(charge);
    if (!charged) throw Error("Unexpected quota result");
    let [dayUsed, monthUsed, premUsed] = charged;
    try {
      const selected = await selectResearchFacts(modelMeta.id, facts);
      return res.json({
        model: modelMeta.id,
        tierClass: modelMeta.tierClass,
        facts: selected,
        credits: {
          used: dayUsed,
          limit: limits.dailyLimit,
          monthlyUsed: monthUsed,
          monthlyLimit: limits.monthlyLimit,
          premiumUsed: premUsed,
          premiumLimit: limits.premiumMonthlyLimit,
        },
      });
    } catch (error) {
      const release = await releaseResearchReservation(reservationKeys, isPrem);
      if (release.counters) [dayUsed, monthUsed, premUsed] = release.counters;
      if (release.status === "UNCONFIRMED")
        logStructuredJson("error", "research_refund_unconfirmed", {
          requestId,
          model: modelMeta.id,
        });
      const failure =
        error instanceof ResearchModelHttpError
          ? { providerStatus: error.status }
          : {
              reason:
                error instanceof ResearchModelOutputError
                  ? error.reason
                  : error instanceof TypeError
                    ? "transport"
                    : "unusable_completion",
            };
      logStructuredJson("warn", "research_model_failed", {
        model: modelMeta.id,
        ...failure,
      });
      return res.status(502).json({
        error:
          "The model could not finish. Search and the screener are still available.",
        credits: {
          used: dayUsed,
          limit: limits.dailyLimit,
          monthlyUsed: monthUsed,
          monthlyLimit: limits.monthlyLimit,
          premiumUsed: premUsed,
          premiumLimit: limits.premiumMonthlyLimit,
        },
        refunded: release.status === "CONFIRMED",
        refundStatus: release.status,
      });
    }
  } catch {
    return res.status(503).json({
      error: "AI research is temporarily unavailable. Try again later.",
    });
  }
});

searchResearchRouter.get("/threads/:id", async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.authMethod !== "session" || !req.user)
    return res.status(401).json({ error: "Sign in for AI research." });
  const idParsed = z.uuid().safeParse(req.params.id);
  if (!idParsed.success)
    return res.status(404).json({ error: "Research thread not found." });
  const thread = await getResearchThread(req.user.id, idParsed.data);
  if (!thread)
    return res
      .status(404)
      .json({ error: "Research thread not found or expired." });
  return res.json({ thread });
});

searchResearchRouter.post("/ask", async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.authMethod !== "session" || !req.user)
    return res.status(401).json({ error: "Sign in for AI research." });
  const parsed = AskResearchInput.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: "Enter a research question and select a valid model." });
  const { model: requestedModel, requestId } = parsed.data;
  const startedAt = Date.now();

  const abortController = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) abortController.abort();
  });

  try {
    const { rows } = await pool.query<{ tier: string }>(
      "SELECT tier FROM users WHERE id = $1",
      [req.user.id],
    );
    const user = rows[0];
    if (!user)
      return res.status(401).json({ error: "Sign in for AI research." });
    const limits = aiPlanLimits(user.tier);
    const resolved = resolveResearchModel(requestedModel, limits.isPaid);
    if (!resolved.resolved) {
      return res.status(resolved.error?.status ?? 503).json({
        error:
          resolved.error?.message ??
          "Selected model is unavailable. Refresh the model list and try again.",
      });
    }
    const modelMeta = resolved.resolved;
    const isPrem = modelMeta.tierClass === "premium";

    const period = mcpPeriods(Date.now());
    const prefix = "search-ai:quota:{user:" + req.user.id + "}:";
    const dayKey = prefix + period.day;
    const monthKey = prefix + "m:" + period.month;
    const premKey = prefix + "pm:" + period.month;
    const reservationKeys = [
      dayKey,
      monthKey,
      premKey,
      prefix + "request:" + requestId,
    ];
    const charge = await cache.runQuotaScript(chargeScript, reservationKeys, [
      limits.dailyLimit,
      limits.monthlyLimit,
      limits.premiumMonthlyLimit,
      isPrem ? "1" : "0",
      period.nextDay,
      period.nextMonth,
    ]);
    if (charge === -2)
      return res
        .status(409)
        .json({ error: "That research request was already submitted." });
    if (charge === -1) {
      return res.status(429).json({
        error: `Daily AI limit (${limits.dailyLimit}/${limits.dailyLimit}) reached. Access resumes after daily reset.`,
        limitType: "daily",
        resetsAt: new Date(period.nextDay).toISOString(),
      });
    }
    if (charge === -3) {
      return res.status(429).json({
        error: `Monthly AI limit (${limits.monthlyLimit}/${limits.monthlyLimit}) reached. Access resumes next month.`,
        limitType: "monthly",
        resetsAt: new Date(period.nextMonth).toISOString(),
      });
    }
    if (charge === -4) {
      return res.status(429).json({
        error: `Monthly premium model cap (${limits.premiumMonthlyLimit}/${limits.premiumMonthlyLimit}) reached. Standard models and Auto remain available within your monthly allowance.`,
        limitType: "premium_monthly",
        resetsAt: new Date(period.nextMonth).toISOString(),
      });
    }
    const charged = parseUsageCounters(charge);
    if (!charged) throw Error("Unexpected quota result");
    let [dayUsed, monthUsed, premUsed] = charged;

    try {
      const outcome = await runConversationalResearch(
        req.user.id,
        { ...parsed.data, model: modelMeta.id },
        abortController.signal,
        fetch,
        modelMeta,
        saveActiveResearchThread,
      );
      let refundStatus: "CONFIRMED" | "UNCONFIRMED" | "NOT_REQUIRED" =
        "NOT_REQUIRED";
      if (
        outcome.needsClarification ||
        outcome.citations.length === 0 ||
        outcome.guardrailBlocked
      ) {
        const release = await releaseResearchReservation(
          reservationKeys,
          isPrem,
        );
        refundStatus = release.status;
        if (release.counters) [dayUsed, monthUsed, premUsed] = release.counters;
        if (refundStatus === "UNCONFIRMED")
          logStructuredJson("error", "research_refund_unconfirmed", {
            requestId,
            model: modelMeta.id,
          });
      }
      logStructuredJson("info", "research_ai_telemetry", {
        model: modelMeta.id,
        requestedModel,
        provider: modelMeta.provider,
        tierClass: modelMeta.tierClass,
        outcome: outcome.guardrailBlocked
          ? "guardrail_blocked"
          : outcome.needsClarification
            ? "clarification"
            : "ok",
        ...(outcome.guardrailReason
          ? { guardrailReason: outcome.guardrailReason }
          : {}),
        latencyMs: Date.now() - startedAt,
        usageReported: Boolean(outcome.usage),
        promptTokens: outcome.usage?.promptTokens ?? null,
        completionTokens: outcome.usage?.completionTokens ?? null,
        estimatedCostUsd: outcome.usage?.estimatedCostUsd ?? null,
      });
      return res.json({
        ...outcome,
        requestedModel,
        refundStatus,
        credits: {
          used: dayUsed,
          limit: limits.dailyLimit,
          monthlyUsed: monthUsed,
          monthlyLimit: limits.monthlyLimit,
          premiumUsed: premUsed,
          premiumLimit: limits.premiumMonthlyLimit,
          resetsAt: new Date(period.nextDay).toISOString(),
        },
      });
    } catch (error) {
      const release = await releaseResearchReservation(reservationKeys, isPrem);
      if (release.counters) [dayUsed, monthUsed, premUsed] = release.counters;
      if (release.status === "UNCONFIRMED")
        logStructuredJson("error", "research_refund_unconfirmed", {
          requestId,
          model: modelMeta.id,
        });
      const failure = abortController.signal.aborted
        ? { reason: "canceled" }
        : error instanceof ResearchModelHttpError
          ? { providerStatus: error.status, reason: "http_error" }
          : {
              reason:
                error instanceof ResearchModelOutputError
                  ? error.reason
                  : error instanceof Error && error.name === "TimeoutError"
                    ? "timeout"
                    : "unusable_completion",
            };
      logStructuredJson("warn", "research_ai_telemetry", {
        model: modelMeta.id,
        requestedModel,
        provider: modelMeta.provider,
        tierClass: modelMeta.tierClass,
        outcome: "failed",
        latencyMs: Date.now() - startedAt,
        ...failure,
      });
      const creditsPayload = {
        used: dayUsed,
        limit: limits.dailyLimit,
        monthlyUsed: monthUsed,
        monthlyLimit: limits.monthlyLimit,
        premiumUsed: premUsed,
        premiumLimit: limits.premiumMonthlyLimit,
        resetsAt: new Date(period.nextDay).toISOString(),
      };
      const refunded = release.status === "CONFIRMED";
      if (abortController.signal.aborted) {
        return res.status(499).json({
          error: "Request canceled.",
          credits: creditsPayload,
          refunded,
          refundStatus: release.status,
        });
      }
      const status = failure.reason === "timeout" ? 504 : 502;
      return res.status(status).json({
        error:
          "The model could not finish. Your draft is preserved and normal search is still available.",
        credits: creditsPayload,
        refunded,
        refundStatus: release.status,
      });
    }
  } catch {
    return res.status(503).json({
      error: "AI research is temporarily unavailable. Try again later.",
    });
  }
});
