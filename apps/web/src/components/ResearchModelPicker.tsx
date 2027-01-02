"use client";

import { readBrowserToken } from "@/lib/browserSession";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { formatNumber } from "@/lib/format";
import styles from "./ConnectAi.module.css";

type ResearchTarget =
  | { kind: "company"; symbol: string }
  | { kind: "screen"; formula: string };
const Catalog = z.object({ models: z.array(z.string()) });
const Result = z.object({
  model: z.string(),
  facts: z.array(
    z.object({
      id: z.string(),
      symbol: z.string(),
      label: z.string(),
      value: z.number(),
      unit: z.string(),
      source: z.string(),
      asOfDate: z.string().nullable(),
      fiscalBasis: z.string().nullable(),
      accountingBasis: z.string().nullable(),
    }),
  ),
  credits: z.object({ used: z.number(), limit: z.number() }),
});
const ErrorPayload = z.object({ error: z.string() });
const units: Record<string, string> = {
  PERCENT: "%",
  INR: " INR",
  INR_CR: " INR crore",
  RATIO: "×",
};

export function ResearchModelPicker({
  target,
  onOpen,
}: {
  target: ResearchTarget | null;
  onOpen?: () => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const inflight = useRef<AbortController | null>(null);
  const [opened, setOpened] = useState(false);
  const [models, setModels] = useState<string[] | null>(null);
  const [model, setModel] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<z.infer<typeof Result> | null>(null);

  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    async function catalog() {
      try {
        const response = await fetch("/api/v1/research-ai/models", {
          signal: controller.signal,
        });
        if (!response.ok) throw Error("Could not load the model catalog.");
        const data = Catalog.parse(await response.json());
        if (controller.signal.aborted) return;
        setModels(data.models);
        setModel((previous) =>
          data.models.includes(previous) ? previous : (data.models[0] ?? ""),
        );
      } catch {
        if (!controller.signal.aborted)
          setNotice("The model catalog could not be loaded.");
      }
    }
    void catalog();
    return () => controller.abort();
  }, [opened]);

  async function analyze() {
    if (!target || !model || sending) return;
    const token = readBrowserToken();
    if (!token) {
      setNotice("Sign in to use AI research.");
      return;
    }
    const controller = new AbortController();
    inflight.current?.abort();
    inflight.current = controller;
    setResult(null);
    setNotice("");
    setSending(true);
    try {
      const response = await fetch("/api/v1/research-ai/analyze", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify({ model, target, requestId: crypto.randomUUID() }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const failure = ErrorPayload.safeParse(body);
        throw Error(
          failure.success
            ? failure.data.error
            : "AI research is temporarily unavailable.",
        );
      }
      if (!controller.signal.aborted) setResult(Result.parse(body));
    } catch (error) {
      if (!controller.signal.aborted)
        setNotice(
          error instanceof Error && !(error instanceof z.ZodError)
            ? error.message
            : "AI research returned an unexpected response.",
        );
    } finally {
      if (inflight.current === controller) {
        inflight.current = null;
        setSending(false);
      }
    }
  }

  function close() {
    inflight.current?.abort();
    setOpened(false);
    setModels(null);
    setNotice("");
    setResult(null);
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-sm"
        onClick={() => {
          onOpen?.();
          dialog.current?.showModal();
          setOpened(true);
        }}
      >
        Select Model
      </button>
      <dialog
        ref={dialog}
        className={styles.panel}
        aria-labelledby={id}
        onClose={close}
      >
        <header className={styles.header}>
          <h2 id={id}>AI Research</h2>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </header>
        <p>
          {target?.kind === "company"
            ? "Company: " + target.symbol
            : target?.kind === "screen"
              ? "Analyze the current screen."
              : "Enter an exact company name or ticker to analyze it."}
        </p>
        {models?.length === 0 && (
          <p>
            AI research is currently unavailable. Normal search and screening
            are available.
          </p>
        )}
        {models && models.length > 0 && (
          <label>
            Model
            <select
              value={model}
              onChange={(event) => setModel(event.target.value)}
              disabled={sending}
            >
              {models.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!target || !model || !models?.includes(model) || sending}
          onClick={() => void analyze()}
        >
          {sending ? "Analyzing…" : "Ask / Analyze"}
        </button>
        <p role="status">
          {notice}
          {notice.startsWith("Sign in") && (
            <>
              {" "}
              <Link href="/login">Sign in</Link>
            </>
          )}
        </p>
        {result && (
          <section>
            <h3>Selected evidence</h3>
            <p>
              {result.model} · {result.credits.used} / {result.credits.limit} AI
              credits today
            </p>
            <ul>
              {result.facts.map((fact) => (
                <li key={fact.id}>
                  <strong>
                    {fact.symbol} · {fact.label}
                  </strong>{" "}
                  {formatNumber(fact.value)}
                  {units[fact.unit] ?? ""}
                  <div>
                    <small>
                      {fact.source} · {fact.asOfDate ?? "Date unavailable"} ·{" "}
                      {fact.fiscalBasis ?? "Fiscal basis unavailable"} ·{" "}
                      {fact.accountingBasis ?? "Accounting basis unavailable"}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p>
          <small>
            Educational research based on reported data. Model output does not
            place trades.
          </small>
        </p>
      </dialog>
    </>
  );
}
