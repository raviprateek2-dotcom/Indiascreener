import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { cache } from '../../cache/redis.js';
import { mcpPeriods } from '../../domain/mcpPolicy.js';
import {
  collectResearchFacts,
  getResearchModelCatalog,
  ResearchModelHttpError,
  ResearchModelOutputError,
  ResearchTarget,
  resolveResearchModel,
  selectResearchFacts,
} from '../../application/searchResearch.js';
import { AskResearchInput, getResearchThread, runConversationalResearch } from '../../application/researchChat.js';
import { logStructuredJson } from '../middleware.js';

const Analyze = z.object({ target: ResearchTarget, model: z.string().min(1).max(120), requestId: z.uuid() });
export const searchResearchRouter = Router();

searchResearchRouter.get('/models', (_req, res) => {
  res.set('Cache-Control', 'no-store').json(getResearchModelCatalog());
});

function aiPlanLimits(tier: string | null | undefined) {
  const isPaid = tier === 'PREMIUM' || tier === 'PRO' || tier === 'POWER';
  const envNum = (key: string, fallback: number) => {
    const raw = Number(process.env[key]);
    return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : fallback;
  };
  return isPaid
    ? {
        plan: 'PAID' as const,
        isPaid: true,
        dailyLimit: envNum('AI_PAID_DAILY_LIMIT', 50),
        monthlyLimit: envNum('AI_PAID_MONTHLY_LIMIT', 500),
        premiumMonthlyLimit: envNum('AI_PAID_PREMIUM_MONTHLY_LIMIT', 100),
      }
    : {
        plan: 'FREE' as const,
        isPaid: false,
        dailyLimit: envNum('AI_FREE_DAILY_LIMIT', 5),
        monthlyLimit: envNum('AI_FREE_MONTHLY_LIMIT', 50),
        premiumMonthlyLimit: 0,
      };
}

// Atomic reservation across daily, monthly, optional premium-monthly, and requestId idempotency.
// KEYS: [1]=dayKey, [2]=monthKey, [3]=premiumMonthKey, [4]=requestIdKey
// ARGV: [1]=dailyLimit, [2]=monthlyLimit, [3]=premiumMonthlyLimit, [4]=isPremium('1'|'0'), [5]=nextDayMs, [6]=nextMonthMs
// Returns JSON array `[dayUsed, monthUsed, premUsed]` or negative code:
// -2 = duplicate requestId, -1 = daily exceeded, -3 = monthly exceeded, -4 = premium monthly exceeded
const chargeScript = [
  "if redis.call('EXISTS', KEYS[4]) == 1 then return -2 end",
  "local dayUsed = tonumber(redis.call('GET', KEYS[1]) or '0')",
  'if dayUsed >= tonumber(ARGV[1]) then return -1 end',
  "local monthUsed = tonumber(redis.call('GET', KEYS[2]) or '0')",
  'if monthUsed >= tonumber(ARGV[2]) then return -3 end',
  "local isPrem = ARGV[4] == '1'",
  "local premUsed = tonumber(redis.call('GET', KEYS[3]) or '0')",
  'if isPrem and premUsed >= tonumber(ARGV[3]) then return -4 end',
  "dayUsed = redis.call('INCR', KEYS[1])",
  "redis.call('PEXPIREAT', KEYS[1], ARGV[5])",
  "monthUsed = redis.call('INCR', KEYS[2])",
  "redis.call('PEXPIREAT', KEYS[2], ARGV[6])",
  'if isPrem then',
  "  premUsed = redis.call('INCR', KEYS[3])",
  "  redis.call('PEXPIREAT', KEYS[3], ARGV[6])",
  'end',
  "redis.call('SET', KEYS[4], '1', 'PXAT', ARGV[5])",
  "return { dayUsed, monthUsed, premUsed }",
].join('\n');

// Atomic refund if inference fails before delivering an answer or is canceled pre-completion.
// KEYS: [1]=dayKey, [2]=monthKey, [3]=premiumMonthKey
// ARGV: [1]=isPremium('1'|'0')
const refundScript = [
  "local d = tonumber(redis.call('GET', KEYS[1]) or '0')",
  "if d > 0 then d = redis.call('DECR', KEYS[1]) end",
  "local m = tonumber(redis.call('GET', KEYS[2]) or '0')",
  "if m > 0 then m = redis.call('DECR', KEYS[2]) end",
  "local p = tonumber(redis.call('GET', KEYS[3]) or '0')",
  "if ARGV[1] == '1' and p > 0 then p = redis.call('DECR', KEYS[3]) end",
  "return { d, m, p }",
].join('\n');

const readUsageScript = [
  "return { tonumber(redis.call('GET', KEYS[1]) or '0'), tonumber(redis.call('GET', KEYS[2]) or '0'), tonumber(redis.call('GET', KEYS[3]) or '0') }",
].join('\n');

searchResearchRouter.get('/usage', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.authMethod !== 'session' || !req.user) return res.status(401).json({ error: 'Sign in to inspect AI usage.' });
  try {
    const { rows } = await pool.query<{ tier: string }>('SELECT tier FROM users WHERE id = $1', [req.user.id]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Sign in to inspect AI usage.' });
    const limits = aiPlanLimits(user.tier);
    const period = mcpPeriods(Date.now());
    const prefix = 'search-ai:quota:{user:' + req.user.id + '}:';
    const raw = await cache.runQuotaScript(
      readUsageScript,
      [prefix + period.day, prefix + 'm:' + period.month, prefix + 'pm:' + period.month],
      [],
    ) as [number, number, number];
    const [dailyUsed = 0, monthlyUsed = 0, premiumUsed = 0] = Array.isArray(raw) ? raw.map(Number) : [0, 0, 0];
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
      cancellationPolicy: 'Requests that fail before delivering a cited answer or are canceled before completion release their reservation automatically.',
    });
  } catch {
    return res.status(503).json({ error: 'Usage counters are temporarily unavailable.' });
  }
});

searchResearchRouter.post('/analyze', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.authMethod !== 'session' || !req.user) return res.status(401).json({ error: 'Sign in for AI research.' });
  const parsed = Analyze.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Select a valid model and a company or screen.' });
  const { target, model: requestedModel, requestId } = parsed.data;

  try {
    const { rows } = await pool.query<{ tier: string }>('SELECT tier FROM users WHERE id = $1', [req.user.id]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Sign in for AI research.' });
    const limits = aiPlanLimits(user.tier);
    const resolved = resolveResearchModel(requestedModel, limits.isPaid);
    if (!resolved.resolved) {
      return res.status(resolved.error?.status ?? 503).json({
        error: resolved.error?.message ?? 'That research model is unavailable.',
      });
    }
    const modelMeta = resolved.resolved;
    const isPrem = modelMeta.tierClass === 'premium';

    const facts = await collectResearchFacts(target);
    if (!facts.length) return res.status(422).json({ error: 'This company or screen has no usable public evidence.' });
    const period = mcpPeriods(Date.now());
    const prefix = 'search-ai:quota:{user:' + req.user.id + '}:';
    const dayKey = prefix + period.day;
    const monthKey = prefix + 'm:' + period.month;
    const premKey = prefix + 'pm:' + period.month;
    const charge = await cache.runQuotaScript(
      chargeScript,
      [dayKey, monthKey, premKey, prefix + 'request:' + requestId],
      [limits.dailyLimit, limits.monthlyLimit, limits.premiumMonthlyLimit, isPrem ? '1' : '0', period.nextDay, period.nextMonth],
    );
    if (charge === -2) return res.status(409).json({ error: 'That analysis request was already submitted.' });
    if (charge === -1) return res.status(429).json({ error: `Daily AI limit (${limits.dailyLimit}/${limits.dailyLimit}) reached.`, limitType: 'daily', resetsAt: new Date(period.nextDay).toISOString() });
    if (charge === -3) return res.status(429).json({ error: `Monthly AI limit (${limits.monthlyLimit}/${limits.monthlyLimit}) reached.`, limitType: 'monthly', resetsAt: new Date(period.nextMonth).toISOString() });
    if (charge === -4) return res.status(429).json({ error: `Monthly premium model cap (${limits.premiumMonthlyLimit}/${limits.premiumMonthlyLimit}) reached.`, limitType: 'premium_monthly', resetsAt: new Date(period.nextMonth).toISOString() });
    if (!Array.isArray(charge)) throw Error('Unexpected quota result');
    let [dayUsed, monthUsed, premUsed] = charge.map(Number);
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
      const afterRefund = await cache.runQuotaScript(refundScript, [dayKey, monthKey, premKey], [isPrem ? '1' : '0']).catch(() => null);
      if (Array.isArray(afterRefund)) [dayUsed, monthUsed, premUsed] = afterRefund.map(Number);
      const failure = error instanceof ResearchModelHttpError
        ? { providerStatus: error.status }
        : { reason: error instanceof ResearchModelOutputError ? error.reason :
            error instanceof TypeError ? 'transport' : 'unusable_completion' };
      logStructuredJson('warn', 'research_model_failed', { model: modelMeta.id, ...failure });
      return res.status(502).json({
        error: 'The model could not finish. Search and the screener are still available.',
        credits: {
          used: dayUsed,
          limit: limits.dailyLimit,
          monthlyUsed: monthUsed,
          monthlyLimit: limits.monthlyLimit,
          premiumUsed: premUsed,
          premiumLimit: limits.premiumMonthlyLimit,
        },
        refunded: afterRefund !== null,
      });
    }
  } catch {
    return res.status(503).json({ error: 'AI research is temporarily unavailable. Try again later.' });
  }
});

searchResearchRouter.get('/threads/:id', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.authMethod !== 'session' || !req.user) return res.status(401).json({ error: 'Sign in for AI research.' });
  const idParsed = z.uuid().safeParse(req.params.id);
  if (!idParsed.success) return res.status(404).json({ error: 'Research thread not found.' });
  const thread = await getResearchThread(req.user.id, idParsed.data);
  if (!thread) return res.status(404).json({ error: 'Research thread not found or expired.' });
  return res.json({ thread });
});

searchResearchRouter.post('/ask', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.authMethod !== 'session' || !req.user) return res.status(401).json({ error: 'Sign in for AI research.' });
  const parsed = AskResearchInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter a research question and select a valid model.' });
  const { model: requestedModel, requestId } = parsed.data;
  const startedAt = Date.now();

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abortController.abort();
  });

  try {
    const { rows } = await pool.query<{ tier: string }>('SELECT tier FROM users WHERE id = $1', [req.user.id]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Sign in for AI research.' });
    const limits = aiPlanLimits(user.tier);
    const resolved = resolveResearchModel(requestedModel, limits.isPaid);
    if (!resolved.resolved) {
      return res.status(resolved.error?.status ?? 503).json({
        error: resolved.error?.message ?? 'Selected model is unavailable. Refresh the model list and try again.',
      });
    }
    const modelMeta = resolved.resolved;
    const isPrem = modelMeta.tierClass === 'premium';

    const period = mcpPeriods(Date.now());
    const prefix = 'search-ai:quota:{user:' + req.user.id + '}:';
    const dayKey = prefix + period.day;
    const monthKey = prefix + 'm:' + period.month;
    const premKey = prefix + 'pm:' + period.month;
    const charge = await cache.runQuotaScript(
      chargeScript,
      [dayKey, monthKey, premKey, prefix + 'request:' + requestId],
      [
        limits.dailyLimit,
        limits.monthlyLimit,
        limits.premiumMonthlyLimit,
        isPrem ? '1' : '0',
        period.nextDay,
        period.nextMonth,
      ],
    );
    if (charge === -2) return res.status(409).json({ error: 'That research request was already submitted.' });
    if (charge === -1) {
      return res.status(429).json({
        error: `Daily AI limit (${limits.dailyLimit}/${limits.dailyLimit}) reached. Access resumes after daily reset.`,
        limitType: 'daily',
        resetsAt: new Date(period.nextDay).toISOString(),
      });
    }
    if (charge === -3) {
      return res.status(429).json({
        error: `Monthly AI limit (${limits.monthlyLimit}/${limits.monthlyLimit}) reached. Access resumes next month.`,
        limitType: 'monthly',
        resetsAt: new Date(period.nextMonth).toISOString(),
      });
    }
    if (charge === -4) {
      return res.status(429).json({
        error: `Monthly premium model cap (${limits.premiumMonthlyLimit}/${limits.premiumMonthlyLimit}) reached. Standard models and Auto remain available within your monthly allowance.`,
        limitType: 'premium_monthly',
        resetsAt: new Date(period.nextMonth).toISOString(),
      });
    }
    if (!Array.isArray(charge)) {
      throw Error('Unexpected quota result');
    }
    let [dayUsed, monthUsed, premUsed] = charge.map(Number);

    try {
      const outcome = await runConversationalResearch(
        req.user.id,
        { ...parsed.data, model: modelMeta.id },
        abortController.signal,
        fetch,
        modelMeta,
      );
      if (outcome.needsClarification || outcome.citations.length === 0 || outcome.guardrailBlocked) {
        const afterRefund = await cache.runQuotaScript(refundScript, [dayKey, monthKey, premKey], [isPrem ? '1' : '0']).catch(() => null);
        if (Array.isArray(afterRefund)) [dayUsed, monthUsed, premUsed] = afterRefund.map(Number);
      }
      logStructuredJson('info', 'research_ai_telemetry', {
        model: modelMeta.id,
        requestedModel,
        provider: modelMeta.provider,
        tierClass: modelMeta.tierClass,
        outcome: outcome.guardrailBlocked ? 'guardrail_blocked' : outcome.needsClarification ? 'clarification' : 'ok',
        ...(outcome.guardrailReason ? { guardrailReason: outcome.guardrailReason } : {}),
        latencyMs: Date.now() - startedAt,
        usageReported: Boolean(outcome.usage),
        promptTokens: outcome.usage?.promptTokens ?? null,
        completionTokens: outcome.usage?.completionTokens ?? null,
        estimatedCostUsd: outcome.usage?.estimatedCostUsd ?? null,
      });
      return res.json({
        ...outcome,
        requestedModel,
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
      const afterRefund = await cache.runQuotaScript(refundScript, [dayKey, monthKey, premKey], [isPrem ? '1' : '0']).catch(() => null);
      if (Array.isArray(afterRefund)) [dayUsed, monthUsed, premUsed] = afterRefund.map(Number);
      const failure = abortController.signal.aborted
        ? { reason: 'canceled' }
        : error instanceof ResearchModelHttpError
          ? { providerStatus: error.status, reason: 'http_error' }
          : {
              reason: error instanceof ResearchModelOutputError
                ? error.reason
                : error instanceof Error && error.name === 'TimeoutError'
                  ? 'timeout'
                  : 'unusable_completion',
            };
      logStructuredJson('warn', 'research_ai_telemetry', {
        model: modelMeta.id,
        requestedModel,
        provider: modelMeta.provider,
        tierClass: modelMeta.tierClass,
        outcome: 'failed',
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
      const refunded = Array.isArray(afterRefund);
      if (abortController.signal.aborted) {
        return res.status(499).json({ error: 'Request canceled.', credits: creditsPayload, refunded });
      }
      const status = failure.reason === 'timeout' ? 504 : 502;
      return res.status(status).json({
        error: 'The model could not finish. Your draft is preserved and normal search is still available.',
        credits: creditsPayload,
        refunded,
      });
    }
  } catch {
    return res.status(503).json({ error: 'AI research is temporarily unavailable. Try again later.' });
  }
});
