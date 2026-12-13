import { afterEach, expect, it, vi } from 'vitest';
import { configuredResearchModels, selectResearchFacts } from '../../src/screener/application/searchResearch.js';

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

it('returns the original evidence and rejects invented or duplicate fact IDs', async () => {
  const fakeProvider = (factIds: string[]) => vi.fn(async () => Response.json({
    choices: [{ message: { content: JSON.stringify({ factIds }) } }],
  }));
  expect(await selectResearchFacts('fixture/model', [fact], fakeProvider(['F1']))).toEqual([fact]);
  await expect(selectResearchFacts('fixture/model', [fact], fakeProvider(['F99']))).rejects.toThrow('Invalid evidence selection');
  await expect(selectResearchFacts('fixture/model', [fact], fakeProvider(['F1', 'F1']))).rejects.toThrow('Invalid evidence selection');
});

it('normalizes the Gateway credential and preserves upstream HTTP status for logs', async () => {
  vi.stubEnv('AI_GATEWAY_API_KEY', 'test-only\r\n');
  const fakeProvider = vi.fn(async (_url: Parameters<typeof fetch>[0], options?: RequestInit) => {
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer test-only');
    return new Response(null, { status: 403 });
  });
  await expect(selectResearchFacts('fixture/model', [fact], fakeProvider)).rejects.toMatchObject({ status: 403 });
});
