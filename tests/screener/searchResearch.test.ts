import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { configuredResearchModels, selectResearchFacts } from '../../src/screener/application/searchResearch.js';

beforeEach(() => {
  vi.stubEnv('INDISCREENER_AI_PROVIDER', '');
  vi.stubEnv('INDISCREENER_AI_MODELS', 'fixture/model');
  vi.stubEnv('AI_GATEWAY_API_KEY', 'test-only');
});
afterEach(() => vi.unstubAllEnvs());

const fact = {
  id: 'F1', symbol: 'TCS', label: 'Last price', value: 3210.5, unit: 'INR' as const,
  source: 'NSE', asOfDate: '2026-12-11', fiscalBasis: null, accountingBasis: null,
};

it('does not enable a hosted LLM without an explicit catalog and credential', () => {
  vi.stubEnv('INDISCREENER_AI_MODELS', 'openai/gpt-5.4,openai/gpt-5.4,unknown');
  vi.stubEnv('AI_GATEWAY_API_KEY', '');
  expect(configuredResearchModels()).toEqual([]);
  vi.stubEnv('AI_GATEWAY_API_KEY', 'test-only');
  expect(configuredResearchModels()).toEqual(['openai/gpt-5.4']);
});

it('preserves selected evidence, bounds redundant selections, and rejects invented IDs', async () => {
  const fakeProvider = (factIds: string[]) => vi.fn(async () => Response.json({
    choices: [{ message: { content: JSON.stringify({ factIds }) } }],
  }));
  expect(await selectResearchFacts('fixture/model', [fact], fakeProvider(['F1']))).toEqual([fact]);
  await expect(selectResearchFacts('fixture/model', [fact], fakeProvider(['F99']))).rejects.toThrow('Invalid evidence selection');
  expect(await selectResearchFacts('fixture/model', [fact], fakeProvider(['F1', 'F1']))).toEqual([fact]);
  const facts = Array.from({ length: 6 }, (_, index) => ({ ...fact, id: `F${index + 1}` }));
  expect(await selectResearchFacts('fixture/model', facts, fakeProvider(facts.map(item => item.id)))).toEqual(facts.slice(0, 5));
});

it('normalizes the Gateway credential and preserves upstream HTTP status for logs', async () => {
  vi.stubEnv('AI_GATEWAY_API_KEY', 'test-only\r\n');
  const fakeProvider = vi.fn(async (_url: Parameters<typeof fetch>[0], options?: RequestInit) => {
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer test-only');
    return new Response(null, { status: 403 });
  });
  await expect(selectResearchFacts('fixture/model', [fact], fakeProvider)).rejects.toMatchObject({ status: 403 });
});

const groqModels = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b'] as const;

it('only advertises the approved Groq models when a Groq credential is configured', async () => {
  vi.stubEnv('INDISCREENER_AI_PROVIDER', 'groq');
  vi.stubEnv('INDISCREENER_AI_MODELS', ['google/gemini-3.1-flash-lite', ...groqModels].join(','));
  vi.stubEnv('GROQ_API_KEY', '');
  vi.stubEnv('VERCEL_ENV', 'preview');
  const noRequest = vi.fn();
  expect(configuredResearchModels()).toEqual([]);
  await expect(selectResearchFacts(groqModels[0], [fact], noRequest)).rejects.toThrow('Research model unavailable');
  expect(noRequest).not.toHaveBeenCalled();
  vi.stubEnv('GROQ_API_KEY', 'groq-test-only');
  expect(configuredResearchModels()).toEqual(groqModels);
  vi.stubEnv('VERCEL_ENV', 'production');
  expect(configuredResearchModels()).toEqual(groqModels);
});

it.each([
  [groqModels[0], 'low'],
  [groqModels[1], 'none'],
])('requests strict evidence IDs from Groq for %s', async (model, effort) => {
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('INDISCREENER_AI_PROVIDER', 'groq');
  vi.stubEnv('INDISCREENER_AI_MODELS', groqModels.join(','));
  vi.stubEnv('GROQ_API_KEY', 'groq-test-only');
  const fakeProvider = vi.fn(async (url: Parameters<typeof fetch>[0], options?: RequestInit) => {
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer groq-test-only');
    expect(JSON.parse(String(options?.body))).toMatchObject({
      model, max_completion_tokens: 768, temperature: 0, reasoning_effort: effort,
      response_format: { type: 'json_schema', json_schema: { strict: true, schema: { properties: {
        factIds: { items: { enum: ['F1'] } },
      } } } },
    });
    return Response.json({ choices: [{ message: { content: '{"factIds":["F1"]}' } }] });
  });
  expect(await selectResearchFacts(model, [fact], fakeProvider)).toEqual([fact]);
});
