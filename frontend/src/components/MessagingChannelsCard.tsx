"use client";

import { useEffect, useState } from "react";

import {
  ApiError,
  fetchMessagingChannels,
  type MessagingChannels,
  updateMessagingChannels,
} from "@/lib/session";

/**
 * Link/unlink Telegram + WhatsApp for alert delivery (Prompt 20 remainder).
 *
 * Each channel shows three honest states: not linked, linked-and-live, or
 * linked-but-the-platform-can't-deliver-yet (the channel isn't configured
 * server-side — WhatsApp is a paid channel that ships off). The card never
 * pretends a message will arrive when it can't.
 */
export function MessagingChannelsCard() {
  const [channels, setChannels] = useState<MessagingChannels | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [telegramId, setTelegramId] = useState("");
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    fetchMessagingChannels()
      .then(setChannels)
      .catch(() => setError("Couldn’t load your messaging channels."))
      .finally(() => setLoading(false));
  }, []);

  async function save(kind: "telegram" | "whatsapp", payload: Parameters<typeof updateMessagingChannels>[0]) {
    setSaving(kind);
    setSaveError(null);
    try {
      const next = await updateMessagingChannels(payload);
      setChannels(next);
      if (kind === "telegram") setTelegramId("");
      if (kind === "whatsapp") setWhatsappPhone("");
    } catch (e) {
      setSaveError(e instanceof ApiError ? e.message : "Couldn’t save. Please try again.");
    } finally {
      setSaving(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-border bg-surface p-5 text-body text-text-secondary">
        Loading messaging channels…
      </div>
    );
  }
  if (error || !channels) {
    return (
      <div className="rounded-lg border border-border bg-surface p-5 text-body text-text-secondary">
        {error ?? "Messaging channels unavailable."}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-card-heading text-text-primary">Messaging channels</h2>
        <p className="text-label text-text-secondary">
          Link Telegram or WhatsApp to also receive triggered alerts there. Turn the per-alert
          toggle on when you create an alert.
        </p>
      </div>

      {/* Telegram */}
      <ChannelRow
        name="Telegram"
        state={channels.telegram}
        notConfiguredNote="Telegram delivery isn’t switched on yet — you can link your account now and it’ll start working once it is."
        onUnlink={() => save("telegram", { clear_telegram: true })}
        unlinking={saving === "telegram"}
      >
        <p className="text-label text-text-secondary">
          Open Telegram, message your alerts bot, then send it{" "}
          <code className="rounded bg-elevated px-1">/start</code>. It replies with your numeric
          chat ID — paste it here.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            value={telegramId}
            onChange={(e) => setTelegramId(e.target.value)}
            placeholder="e.g. 123456789"
            inputMode="numeric"
            className="min-w-[12rem] flex-1 rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            disabled={!telegramId.trim() || saving === "telegram"}
            onClick={() => save("telegram", { telegram_chat_id: telegramId.trim() })}
            className="rounded-md bg-accent px-4 py-2 text-body font-medium text-accent-contrast transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving === "telegram" ? "Saving…" : channels.telegram.linked ? "Update" : "Link"}
          </button>
        </div>
      </ChannelRow>

      {/* WhatsApp */}
      <ChannelRow
        name="WhatsApp"
        state={channels.whatsapp}
        notConfiguredNote="WhatsApp delivery is a paid channel we’re rolling out gradually — link your number now and it’ll activate when we switch it on."
        onUnlink={() => save("whatsapp", { clear_whatsapp: true })}
        unlinking={saving === "whatsapp"}
      >
        <p className="text-label text-text-secondary">
          Enter your WhatsApp number in international format with country code.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            value={whatsappPhone}
            onChange={(e) => setWhatsappPhone(e.target.value)}
            placeholder="e.g. +91 98765 43210"
            inputMode="tel"
            className="min-w-[12rem] flex-1 rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
          />
          <button
            type="button"
            disabled={!whatsappPhone.trim() || saving === "whatsapp"}
            onClick={() => save("whatsapp", { whatsapp_phone: whatsappPhone.trim() })}
            className="rounded-md bg-accent px-4 py-2 text-body font-medium text-accent-contrast transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving === "whatsapp" ? "Saving…" : channels.whatsapp.linked ? "Update" : "Link"}
          </button>
        </div>
      </ChannelRow>

      {saveError ? <p className="text-label text-loss">{saveError}</p> : null}
    </section>
  );
}

function ChannelRow({
  name,
  state,
  notConfiguredNote,
  onUnlink,
  unlinking,
  children,
}: {
  name: string;
  state: MessagingChannels["telegram"];
  notConfiguredNote: string;
  onUnlink: () => void;
  unlinking: boolean;
  children: React.ReactNode;
}) {
  const status = !state.linked
    ? { label: "Not linked", cls: "text-text-secondary" }
    : state.configured
      ? { label: "Linked · live", cls: "text-gain-strong" }
      : { label: "Linked · pending activation", cls: "text-accent" };

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-base p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-body font-semibold text-text-primary">{name}</span>
        <div className="flex items-center gap-3">
          <span className={`text-label ${status.cls}`}>{status.label}</span>
          {state.linked ? (
            <button
              type="button"
              onClick={onUnlink}
              disabled={unlinking}
              className="text-label text-loss hover:underline disabled:opacity-50"
            >
              {unlinking ? "…" : "Unlink"}
            </button>
          ) : null}
        </div>
      </div>
      {state.linked && !state.configured ? (
        <p className="text-label text-accent">{notConfiguredNote}</p>
      ) : null}
      {children}
    </div>
  );
}
