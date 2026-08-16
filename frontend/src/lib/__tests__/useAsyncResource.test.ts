import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/session";
import { clearResourceCache, useAsyncResource } from "@/lib/useAsyncResource";

describe("useAsyncResource", () => {
  beforeEach(() => {
    clearResourceCache();
    vi.clearAllMocks();
  });

  it("starts in loading state and resolves with data", async () => {
    const loadFn = vi.fn().mockResolvedValue({ count: 42 });
    const { result } = renderHook(() => useAsyncResource(loadFn));

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeNull();

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.data).toEqual({ count: 42 });
    expect(result.current.error).toBeNull();
  });

  it("catches ApiError and presents message", async () => {
    const loadFn = vi.fn().mockRejectedValue(new ApiError(404, "Company not found"));
    const { result } = renderHook(() => useAsyncResource(loadFn));

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBe("Company not found");
  });

  it("refetches and updates version when reload is called", async () => {
    let count = 1;
    const loadFn = vi.fn().mockImplementation(() => Promise.resolve({ count: count++ }));
    const { result } = renderHook(() => useAsyncResource(loadFn));

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.data).toEqual({ count: 1 });

    act(() => {
      result.current.reload();
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.data).toEqual({ count: 2 });
    expect(loadFn).toHaveBeenCalledTimes(2);
  });

  it("serves from cache when cacheKey is provided within TTL", async () => {
    const loadFn1 = vi.fn().mockResolvedValue({ version: "v1" });
    const { result: res1 } = renderHook(() =>
      useAsyncResource(loadFn1, { cacheKey: "test-resource", ttlMs: 10_000 }),
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(res1.current.data).toEqual({ version: "v1" });
    expect(loadFn1).toHaveBeenCalledTimes(1);

    // Second hook mounted with same cacheKey
    const loadFn2 = vi.fn().mockResolvedValue({ version: "v2" });
    const { result: res2 } = renderHook(() =>
      useAsyncResource(loadFn2, { cacheKey: "test-resource", ttlMs: 10_000 }),
    );

    expect(res2.current.loading).toBe(false);
    expect(res2.current.data).toEqual({ version: "v1" });
    expect(loadFn2).not.toHaveBeenCalled();
  });
});
