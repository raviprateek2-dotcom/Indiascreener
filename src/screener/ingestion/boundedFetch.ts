import { AsyncLocalStorage } from "node:async_hooks";
import { performance } from "node:perf_hooks";

const MAX_RESPONSE_BYTES = 32 * 1024 * 1024;
const networkBudget = new AsyncLocalStorage<number>();

/** Share a monotonic deadline across every fetch and retry in one scheduled run. */
export function withNetworkBudget<T>(
  budgetMs: number,
  task: () => Promise<T>,
): Promise<T> {
  if (!Number.isFinite(budgetMs) || budgetMs <= 0)
    throw new Error("Invalid network budget");
  const deadline = Math.min(
    networkBudget.getStore() ?? Infinity,
    performance.now() + budgetMs,
  );
  return networkBudget.run(deadline, task);
}

export function remainingNetworkBudgetMs(): number {
  return Math.max(
    0,
    Math.floor((networkBudget.getStore() ?? Infinity) - performance.now()),
  );
}

export async function boundedFetch(
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
  options: {
    limitBytes?: number;
    timeoutMs?: number;
    request?: typeof fetch;
  } = {},
): Promise<Response> {
  const limit = options.limitBytes ?? MAX_RESPONSE_BYTES;
  const remainingMs = Math.floor(
    (networkBudget.getStore() ?? Infinity) - performance.now(),
  );
  const timeoutMs = Math.min(options.timeoutMs ?? 12_000, remainingMs);
  if (timeoutMs <= 0)
    throw new Error("Scheduled ingestion network budget exhausted");
  if (!Number.isSafeInteger(limit) || limit <= 0)
    throw new Error("Invalid response byte limit");
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = init?.signal
    ? AbortSignal.any([init.signal, timeout])
    : timeout;
  const response = await (options.request ?? fetch)(input, { ...init, signal });
  signal.throwIfAborted();
  if (!response.body) return response;
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) {
    await response.body.cancel().catch(() => {});
    throw new Error("Provider response exceeds byte limit");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > limit)
        throw new Error("Provider response exceeds byte limit");
      chunks.push(chunk.value);
    }
    signal.throwIfAborted();
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  // Preserve status and headers; all ingestion consumers use text/json/arrayBuffer.
  const buffer = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Response(buffer, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}
