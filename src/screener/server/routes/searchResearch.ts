import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { cache } from '../../cache/redis.js';
import { mcpPeriods } from '../../domain/mcpPolicy.js';
import { collectResearchFacts, configuredResearchModels, getResearchModelCatalog, ResearchModelHttpError, ResearchModelOutputError, ResearchTarget, selectResearchFacts } from '../../application/searchResearch.js';
import { AskResearchInput, getResearchThread, runConversationalResearch } from '../../application/researchChat.js';
import { logStructuredJson } from '../middleware.js';

const Analyze = z.object({ target: ResearchTarget, model: z.string().min(1).max(120), requestId: z.uuid() });
export const searchResearchRouter = Router();

searchResearchRouter.get('/models', (_req, res) => {
  res.set('Cache-Control', 'no-store').json(getResearchModelCatalog());
});

const chargeScript = [
  "if redis.call('EXISTS', KEYS[2]) == 1 then return -2 end",
  "local used = tonumber(redis.call('GET', KEYS[1]) or '0')",
  'if used >= tonumber(ARGV[1]) then return -1 end',
  "local count = redis.call('INCR', KEYS[1])",
  "redis.call('PEXPIREAT', KEYS[1], ARGV[2])",
  "redis.call('SET', KEYS[2], '1', 'PXAT', ARGV[2])",
  'return count',
].join('\n');

const refundScript = [
  "local used = tonumber(redis.call('GET', KEYS[1]) or '0')",
  'if used > 0 then return redis.call(\'DECR\', KEYS[1]) end',
  'return 0',
].join('\n');

searchResearchRouter.post('/analyze', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.authMethod !== 'session' || !req.user) return res.status(401).json({ error: 'Sign in for AI research.' });
  const parsed = Analyze.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Select a valid model and a company or screen.' });
  const { target, model, requestId } = parsed.data;
  if (!configuredResearchModels().includes(model)) return res.status(503).json({ error: 'That research model is unavailable.' });

  try {
    const { rows } = await pool.query<{ tier: string }>('SELECT tier FROM users WHERE id = $1', [req.user.id]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Sign in for AI research.' });
    const facts = await collectResearchFacts(target);
    if (!facts.length) return res.status(422).json({ error: 'This company or screen has no usable public evidence.' });
    const limit = user.tier === 'PREMIUM' || user.tier === 'PRO' || user.tier === 'POWER' ? 30 : 3;
    const period = mcpPeriods(Date.now());
    const prefix = 'search-ai:quota:{user:' + req.user.id + '}:';
    const charge = await cache.runQuotaScript(chargeScript, [prefix + period.day, prefix + 'request:' + requestId], [limit, period.nextDay]);
    if (charge === -2) return res.status(409).json({ error: 'That analysis request was already submitted.' });
    if (charge === -1) return res.status(429).json({ error: 'Daily AI credits are spent.', resetsAt: new Date(period.nextDay).toISOString() });
    if (typeof charge !== 'number' || !Number.isSafeInteger(charge) || charge < 1 || charge > limit) throw Error('Unexpected quota result');
    try {
      const selected = await selectResearchFacts(model, facts);
      return res.json({ model, facts: selected, credits: { used: charge, limit } });
    } catch (error) {
      const failure = error instanceof ResearchModelHttpError
        ? { providerStatus: error.status }
        : { reason: error instanceof ResearchModelOutputError ? error.reason :
            error instanceof TypeError ? 'transport' : 'unusable_completion' };
      logStructuredJson('warn', 'research_model_failed', { model, ...failure });
      return res.status(502).json({ error: 'The model could not finish. Search and the screener are still available.', credits: { used: charge, limit } });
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
  const { model, requestId } = parsed.data;
  if (!configuredResearchModels().includes(model)) {
    return res.status(503).json({ error: 'Selected model is unavailable. Refresh the model list and try again.' });
  }

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) abortController.abort();
  });

  try {
    const { rows } = await pool.query<{ tier: string }>('SELECT tier FROM users WHERE id = $1', [req.user.id]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Sign in for AI research.' });
    const meta = getResearchModelCatalog().catalog.find((m) => m.id === model);
    const isPro = user.tier === 'PREMIUM' || user.tier === 'PRO' || user.tier === 'POWER';
    if (meta?.planRequired === 'PRO' && !isPro) {
      return res.status(403).json({ error: `${meta.name} requires a Pro Research plan.` });
    }

    const limit = isPro ? 30 : 3;
    const period = mcpPeriods(Date.now());
    const prefix = 'search-ai:quota:{user:' + req.user.id + '}:';
    const quotaKey = prefix + period.day;
    const charge = await cache.runQuotaScript(chargeScript, [quotaKey, prefix + 'request:' + requestId], [limit, period.nextDay]);
    if (charge === -2) return res.status(409).json({ error: 'That research request was already submitted.' });
    if (charge === -1) return res.status(429).json({ error: 'Daily AI credits are spent.', resetsAt: new Date(period.nextDay).toISOString() });
    if (typeof charge !== 'number' || !Number.isSafeInteger(charge) || charge < 1 || charge > limit) {
      throw Error('Unexpected quota result');
    }

    try {
      const outcome = await runConversationalResearch(req.user.id, parsed.data, abortController.signal);
      let used = charge;
      if (outcome.needsClarification || outcome.citations.length === 0) {
        const afterRefund = await cache.runQuotaScript(refundScript, [quotaKey], []).catch(() => charge);
        if (typeof afterRefund === 'number') used = afterRefund;
      }
      return res.json({ ...outcome, credits: { used, limit } });
    } catch (error) {
      const afterRefund = await cache.runQuotaScript(refundScript, [quotaKey], []).catch(() => charge);
      const used = typeof afterRefund === 'number' ? afterRefund : charge;
      if (abortController.signal.aborted) {
        return res.status(499).json({ error: 'Request canceled.', credits: { used, limit }, refunded: true });
      }
      const failure = error instanceof ResearchModelHttpError
        ? { providerStatus: error.status }
        : {
            reason: error instanceof ResearchModelOutputError
              ? error.reason
              : error instanceof Error && error.name === 'TimeoutError'
                ? 'timeout'
                : 'unusable_completion',
          };
      logStructuredJson('warn', 'research_ask_failed', { model, ...failure });
      const status = failure.reason === 'timeout' ? 504 : 502;
      return res.status(status).json({
        error: 'The model could not finish. Your draft is preserved and normal search is still available.',
        credits: { used, limit },
        refunded: true,
      });
    }
  } catch {
    return res.status(503).json({ error: 'AI research is temporarily unavailable. Try again later.' });
  }
});
