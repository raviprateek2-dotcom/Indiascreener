import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../../db/pool.js';
import { cache } from '../../cache/redis.js';
import { mcpPeriods } from '../../domain/mcpPolicy.js';
import { collectResearchFacts, configuredResearchModels, ResearchModelHttpError, ResearchModelOutputError, ResearchTarget, selectResearchFacts } from '../../application/searchResearch.js';
import { logStructuredJson } from '../middleware.js';

const Analyze = z.object({ target: ResearchTarget, model: z.string().min(1).max(120), requestId: z.uuid() });
export const searchResearchRouter = Router();

searchResearchRouter.get('/models', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ models: configuredResearchModels() });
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
