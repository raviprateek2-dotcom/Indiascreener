"use client";

import { useEffect, useId, useState } from "react";
import {
  ALERT_PRESET_TEMPLATES,
  METRIC_OPTIONS,
  saveCompoundAlert,
  simulateAlertDispatch,
  type AlertPresetTemplate,
  type AlertTriggerEvent,
  type CompoundAlertCondition,
  type CompoundAlertRule,
} from "@/lib/alertsEngine";
import type { CompanyDetail } from "@/lib/types";

interface CompoundAlertModalProps {
  company: CompanyDetail;
  isOpen: boolean;
  onClose: () => void;
  onSaveSuccess?: (rule: CompoundAlertRule) => void;
}

export function CompoundAlertModal({
  company,
  isOpen,
  onClose,
  onSaveSuccess,
}: CompoundAlertModalProps) {
  const modalId = useId();
  const symbol = company.symbol;
  const companyName = company.name;

  const [ruleName, setRuleName] = useState(`${symbol} Smart Alert`);
  const [combinator, setCombinator] = useState<"AND" | "OR">("AND");
  const [conditions, setConditions] = useState<CompoundAlertCondition[]>([
    {
      id: "cond_1",
      metric: "pe",
      label: "P/E Ratio",
      operator: "lte",
      value: 25,
      unit: "x",
    },
    {
      id: "cond_2",
      metric: "rsi",
      label: "14-Day RSI",
      operator: "lte",
      value: 35,
      unit: "",
    },
  ]);

  const [channels, setChannels] = useState({
    telegram: true,
    whatsapp: false,
    in_app: true,
    email: false,
  });

  const [telegramChatId, setTelegramChatId] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");

  const [isSimulating, setIsSimulating] = useState(false);
  const [simResult, setSimResult] = useState<{
    success: boolean;
    latency_ms: number;
    message: string;
    payloadPreview?: string;
  } | null>(null);

  const [saveSuccess, setSaveSuccess] = useState(false);

  // Close on Escape
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function applyPreset(preset: AlertPresetTemplate) {
    setRuleName(`${symbol} - ${preset.name}`);
    setCombinator(preset.combinator);
    setConditions(
      preset.conditions.map((c, idx) => ({
        ...c,
        id: `preset_cond_${idx}_${Date.now()}`,
      })),
    );
    setSimResult(null);
  }

  function addCondition() {
    const defaultMetric = METRIC_OPTIONS[0];
    setConditions((prev) => [
      ...prev,
      {
        id: `cond_${Date.now()}`,
        metric: defaultMetric.metric,
        label: defaultMetric.label,
        operator: "lte",
        value: defaultMetric.defaultVal,
        unit: defaultMetric.unit,
      },
    ]);
  }

  function updateCondition(
    id: string,
    updates: Partial<CompoundAlertCondition>,
  ) {
    setConditions((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...updates };
        if (updates.metric) {
          const opt = METRIC_OPTIONS.find((m) => m.metric === updates.metric);
          if (opt) {
            next.label = opt.label;
            next.unit = opt.unit;
            if (updates.value === undefined) {
              next.value = opt.defaultVal;
            }
          }
        }
        return next;
      }),
    );
  }

  function removeCondition(id: string) {
    setConditions((prev) => prev.filter((c) => c.id !== id));
  }

  async function handleSimulateTest() {
    setIsSimulating(true);
    setSimResult(null);

    const activeChannels = Object.entries(channels)
      .filter(([, active]) => active)
      .map(([ch]) => ch);

    const mockEvent: AlertTriggerEvent = {
      rule_id: "test_rule",
      rule_name: ruleName,
      symbol,
      company_name: companyName,
      cmp: company.snapshot.cmp ?? 0,
      matched_conditions: conditions.map(
        (c) => `${c.label} ${c.operator} ${c.value}${c.unit}`,
      ),
      triggered_at: new Date().toISOString(),
      target_channels: activeChannels.length > 0 ? activeChannels : ["in_app"],
    };

    const targetChannel = channels.telegram
      ? "telegram"
      : channels.whatsapp
        ? "whatsapp"
        : "in_app";

    const res = await simulateAlertDispatch(targetChannel, mockEvent);

    setSimResult({
      ...res,
      payloadPreview: JSON.stringify(mockEvent, null, 2),
    });
    setIsSimulating(false);
  }

  function handleSave() {
    const rule: CompoundAlertRule = {
      id: `rule_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      symbol,
      company_name: companyName,
      name: ruleName,
      conditions,
      combinator,
      channels,
      created_at: new Date().toISOString(),
      is_active: true,
    };

    saveCompoundAlert(rule);
    setSaveSuccess(true);
    if (onSaveSuccess) onSaveSuccess(rule);

    setTimeout(() => {
      setSaveSuccess(false);
      onClose();
    }, 1200);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${modalId}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-base/80 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-border bg-surface shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-elevated/40 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent font-semibold">
              ⚡
            </div>
            <div>
              <h2
                id={`${modalId}-title`}
                className="font-display text-card-heading text-text-primary"
              >
                Multi-Condition Smart Alert
              </h2>
              <p className="text-caption text-text-secondary">
                Configure real-time triggers for {companyName} ({symbol})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-text-secondary hover:bg-elevated hover:text-text-primary"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Preset Templates */}
          <div>
            <label className="block text-label uppercase text-text-secondary mb-2 font-medium">
              1-Click Intelligent Presets
            </label>
            <div className="flex flex-wrap gap-2">
              {ALERT_PRESET_TEMPLATES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="group flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-caption font-medium text-text-primary hover:border-accent hover:bg-elevated transition-all"
                >
                  <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                    {preset.badge}
                  </span>
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Rule Title & Combinator */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label
                htmlFor={`${modalId}-name`}
                className="block text-label uppercase text-text-secondary mb-1.5 font-medium"
              >
                Alert Name
              </label>
              <input
                id={`${modalId}-name`}
                type="text"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                className="w-full rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor={`${modalId}-combinator`}
                className="block text-label uppercase text-text-secondary mb-1.5 font-medium"
              >
                Condition Logic
              </label>
              <select
                id={`${modalId}-combinator`}
                value={combinator}
                onChange={(e) => setCombinator(e.target.value as "AND" | "OR")}
                className="w-full rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
              >
                <option value="AND">Match ALL (AND)</option>
                <option value="OR">Match ANY (OR)</option>
              </select>
            </div>
          </div>

          {/* Active Conditions Builder */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label uppercase text-text-secondary font-medium">
                Active Conditions ({conditions.length})
              </span>
              <button
                type="button"
                onClick={addCondition}
                className="text-caption text-accent hover:underline font-medium"
              >
                + Add Condition
              </button>
            </div>

            {conditions.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-center text-caption text-text-secondary">
                No active conditions. Click &ldquo;+ Add Condition&rdquo; or pick a preset above.
              </p>
            ) : (
              <div className="space-y-2">
                {conditions.map((cond, idx) => (
                  <div
                    key={cond.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-base p-3"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-elevated text-caption font-semibold text-text-secondary">
                      {idx + 1}
                    </span>

                    {/* Metric Select */}
                    <select
                      value={cond.metric}
                      onChange={(e) =>
                        updateCondition(cond.id, {
                          metric: e.target
                            .value as CompoundAlertCondition["metric"],
                        })
                      }
                      aria-label="Condition Metric"
                      className="min-w-[140px] flex-1 rounded border border-border bg-surface px-2.5 py-1.5 text-body text-text-primary focus:border-accent focus:outline-none"
                    >
                      {METRIC_OPTIONS.map((m) => (
                        <option key={m.metric} value={m.metric}>
                          {m.label}
                        </option>
                      ))}
                    </select>

                    {/* Operator Select */}
                    <select
                      value={cond.operator}
                      onChange={(e) =>
                        updateCondition(cond.id, {
                          operator: e.target
                            .value as CompoundAlertCondition["operator"],
                        })
                      }
                      aria-label="Condition Operator"
                      className="w-24 rounded border border-border bg-surface px-2 py-1.5 text-body text-text-primary focus:border-accent focus:outline-none"
                    >
                      <option value="lte">≤</option>
                      <option value="gte">≥</option>
                      <option value="lt">&lt;</option>
                      <option value="gt">&gt;</option>
                      <option value="eq">=</option>
                    </select>

                    {/* Value Input */}
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="any"
                        value={cond.value}
                        onChange={(e) =>
                          updateCondition(cond.id, {
                            value: parseFloat(e.target.value) || 0,
                          })
                        }
                        aria-label="Condition Value"
                        className="w-24 rounded border border-border bg-surface px-2 py-1.5 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
                      />
                      {cond.unit ? (
                        <span className="text-caption font-medium text-text-secondary">
                          {cond.unit}
                        </span>
                      ) : null}
                    </div>

                    {/* Remove Condition */}
                    <button
                      type="button"
                      onClick={() => removeCondition(cond.id)}
                      aria-label="Remove condition"
                      className="ml-auto p-1.5 text-text-secondary hover:text-loss"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Delivery Channels Strip */}
          <div className="rounded-lg border border-border bg-elevated/20 p-4 space-y-3">
            <label className="block text-label uppercase text-text-secondary font-medium">
              Real-Time Dispatch Channels
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="flex items-center gap-2 cursor-pointer text-body text-text-primary">
                <input
                  type="checkbox"
                  checked={channels.telegram}
                  onChange={(e) =>
                    setChannels((c) => ({ ...c, telegram: e.target.checked }))
                  }
                  className="rounded border-border text-accent focus:ring-0"
                />
                <span>Telegram Bot</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-body text-text-primary">
                <input
                  type="checkbox"
                  checked={channels.whatsapp}
                  onChange={(e) =>
                    setChannels((c) => ({ ...c, whatsapp: e.target.checked }))
                  }
                  className="rounded border-border text-accent focus:ring-0"
                />
                <span>WhatsApp</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-body text-text-primary">
                <input
                  type="checkbox"
                  checked={channels.in_app}
                  onChange={(e) =>
                    setChannels((c) => ({ ...c, in_app: e.target.checked }))
                  }
                  className="rounded border-border text-accent focus:ring-0"
                />
                <span>Browser Push</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-body text-text-primary">
                <input
                  type="checkbox"
                  checked={channels.email}
                  onChange={(e) =>
                    setChannels((c) => ({ ...c, email: e.target.checked }))
                  }
                  className="rounded border-border text-accent focus:ring-0"
                />
                <span>Email Digest</span>
              </label>
            </div>

            {channels.telegram ? (
              <div className="pt-2">
                <input
                  type="text"
                  placeholder="Telegram Chat ID (e.g. 987654321) or webhook"
                  value={telegramChatId}
                  onChange={(e) => setTelegramChatId(e.target.value)}
                  className="w-full rounded border border-border bg-base px-3 py-1.5 text-caption text-text-primary focus:border-accent focus:outline-none"
                />
              </div>
            ) : null}

            {channels.whatsapp ? (
              <div className="pt-2">
                <input
                  type="text"
                  placeholder="WhatsApp Mobile Number (+91 98765 43210)"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="w-full rounded border border-border bg-base px-3 py-1.5 text-caption text-text-primary focus:border-accent focus:outline-none"
                />
              </div>
            ) : null}
          </div>

          {/* Test Simulator Output */}
          {simResult ? (
            <div className="rounded-lg border border-gain/30 bg-gain/5 p-4 space-y-2">
              <div className="flex items-center justify-between text-caption font-semibold text-gain">
                <span>✓ Dispatch Simulation Succeeded</span>
                <span className="tabular-nums">
                  Latency: {simResult.latency_ms}ms
                </span>
              </div>
              <p className="text-caption text-text-secondary">
                {simResult.message}
              </p>
              {simResult.payloadPreview ? (
                <pre className="max-h-28 overflow-x-auto rounded bg-base p-2 text-[11px] font-mono text-text-primary border border-border">
                  {simResult.payloadPreview}
                </pre>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-border bg-elevated/40 px-6 py-4">
          <button
            type="button"
            onClick={handleSimulateTest}
            disabled={isSimulating || conditions.length === 0}
            className="rounded-md border border-border bg-surface px-4 py-2 text-caption font-medium text-text-primary hover:bg-elevated disabled:opacity-50 transition-colors"
          >
            {isSimulating ? "Simulating..." : "⚡ Test Dispatch"}
          </button>

          <div className="flex items-center gap-3">
            {saveSuccess ? (
              <span className="text-caption font-semibold text-gain">
                ✓ Alert Saved!
              </span>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-border px-4 py-2 text-caption font-medium text-text-secondary hover:text-text-primary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={conditions.length === 0}
              className="rounded-md bg-accent px-5 py-2 text-caption font-semibold text-accent-contrast hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              Save Alert
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
