import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  configuredResearchModels,
  getResearchModelCatalog,
  selectResearchFacts,
} from "../../src/screener/application/searchResearch.js";

const gatewayModel = "gpt-4o-mini";
const gatewayKey = "vck_research_test_only";

beforeEach(() => {
  for (const key of [
    "INDISCREENER_AI_KILL_SWITCH",
    "INDISCREENER_AI_DISABLED_PROVIDERS",
    "INDISCREENER_PREMIUM_MODELS",
    "INDISCREENER_ENABLE_ANTHROPIC",
    "GROQ_API_KEY",
    "GEMINI_API_KEY",
    "ANTHROPIC_API_KEY",
  ]) {
    vi.stubEnv(key, undefined);
  }
  vi.stubEnv("INDISCREENER_AI_PROVIDER", "gateway");
  vi.stubEnv("INDISCREENER_AI_MODELS", gatewayModel);
  vi.stubEnv("AI_GATEWAY_API_KEY", gatewayKey);
});
afterEach(() => vi.unstubAllEnvs());

const fact = {
  id: "F1",
  symbol: "TCS",
  label: "Last price",
  value: 3210.5,
  unit: "INR" as const,
  source: "NSE",
  asOfDate: "2026-12-11",
  fiscalBasis: null,
  accountingBasis: null,
};

it("requires a usable Gateway credential and rejects configured IDs outside the research catalog", async () => {
  vi.stubEnv(
    "INDISCREENER_AI_MODELS",
    [gatewayModel, gatewayModel, "unknown", "fixture/model"].join(","),
  );
  vi.stubEnv("AI_GATEWAY_API_KEY", "");
  expect(configuredResearchModels()).toEqual([]);
  vi.stubEnv("AI_GATEWAY_API_KEY", "invalid-fixture-key");
  expect(configuredResearchModels()).toEqual([]);
  vi.stubEnv("AI_GATEWAY_API_KEY", gatewayKey);
  expect(configuredResearchModels()).toEqual([
    gatewayModel,
    "gemini-2.5-flash",
  ]);
  expect(getResearchModelCatalog().models).toEqual([
    "auto",
    "gemini-2.5-flash",
    gatewayModel,
  ]);

  const noRequest = vi.fn();
  await expect(
    selectResearchFacts("unknown", [fact], noRequest),
  ).rejects.toThrow("Research model unavailable");
  await expect(
    selectResearchFacts("fixture/model", [fact], noRequest),
  ).rejects.toThrow("Research model unavailable");
  expect(noRequest).not.toHaveBeenCalled();
});

it("preserves selected evidence, bounds redundant selections, and rejects invented IDs", async () => {
  const fakeProvider = (factIds: string[]) =>
    vi.fn(async () =>
      Response.json({
        choices: [{ message: { content: JSON.stringify({ factIds }) } }],
      }),
    );
  expect(
    await selectResearchFacts(gatewayModel, [fact], fakeProvider(["F1"])),
  ).toEqual([fact]);
  await expect(
    selectResearchFacts(gatewayModel, [fact], fakeProvider(["F99"])),
  ).rejects.toThrow("Invalid evidence selection");
  expect(
    await selectResearchFacts(gatewayModel, [fact], fakeProvider(["F1", "F1"])),
  ).toEqual([fact]);
  const facts = Array.from({ length: 6 }, (_, index) => ({
    ...fact,
    id: `F${index + 1}`,
  }));
  expect(
    await selectResearchFacts(
      gatewayModel,
      facts,
      fakeProvider(facts.map((item) => item.id)),
    ),
  ).toEqual(facts.slice(0, 5));
});

it("normalizes the Gateway credential and preserves upstream HTTP status for logs", async () => {
  vi.stubEnv("AI_GATEWAY_API_KEY", gatewayKey + "\r\n");
  const fakeProvider = vi.fn(
    async (url: Parameters<typeof fetch>[0], options?: RequestInit) => {
      expect(url).toBe("https://ai-gateway.vercel.sh/v1/chat/completions");
      expect(new Headers(options?.headers).get("Authorization")).toBe(
        "Bearer " + gatewayKey,
      );
      expect(JSON.parse(String(options?.body)).model).toBe(
        "openai/gpt-4o-mini",
      );
      return new Response(null, { status: 403 });
    },
  );
  await expect(
    selectResearchFacts(gatewayModel, [fact], fakeProvider),
  ).rejects.toMatchObject({ status: 403 });
});

const groqModels = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"] as const;

it("only advertises the approved Groq models when a Groq credential is configured", async () => {
  vi.stubEnv("INDISCREENER_AI_PROVIDER", "groq");
  vi.stubEnv(
    "INDISCREENER_AI_MODELS",
    ["google/gemini-3.1-flash-lite", ...groqModels].join(","),
  );
  vi.stubEnv("GROQ_API_KEY", "");
  vi.stubEnv("AI_GATEWAY_API_KEY", "");
  vi.stubEnv("VERCEL_ENV", "preview");
  const noRequest = vi.fn();
  expect(configuredResearchModels()).toEqual([]);
  await expect(
    selectResearchFacts(groqModels[0], [fact], noRequest),
  ).rejects.toThrow("Research model unavailable");
  expect(noRequest).not.toHaveBeenCalled();
  vi.stubEnv("GROQ_API_KEY", "groq-test-only");
  expect(configuredResearchModels()).toEqual(groqModels);
  vi.stubEnv("VERCEL_ENV", "production");
  expect(configuredResearchModels()).toEqual(groqModels);
});

it.each([
  [groqModels[0], "low"],
  [groqModels[1], "none"],
])("requests strict evidence IDs from Groq for %s", async (model, effort) => {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("INDISCREENER_AI_PROVIDER", "groq");
  vi.stubEnv("INDISCREENER_AI_MODELS", groqModels.join(","));
  vi.stubEnv("GROQ_API_KEY", "groq-test-only");
  const fakeProvider = vi.fn(
    async (url: Parameters<typeof fetch>[0], options?: RequestInit) => {
      expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
      expect(new Headers(options?.headers).get("Authorization")).toBe(
        "Bearer groq-test-only",
      );
      expect(JSON.parse(String(options?.body))).toMatchObject({
        model,
        max_completion_tokens: 768,
        temperature: 0,
        reasoning_effort: effort,
        response_format: {
          type: "json_schema",
          json_schema: {
            strict: true,
            schema: {
              properties: {
                factIds: { items: { enum: ["F1"] } },
              },
            },
          },
        },
      });
      return Response.json({
        choices: [{ message: { content: '{"factIds":["F1"]}' } }],
      });
    },
  );
  expect(await selectResearchFacts(model, [fact], fakeProvider)).toEqual([
    fact,
  ]);
});
