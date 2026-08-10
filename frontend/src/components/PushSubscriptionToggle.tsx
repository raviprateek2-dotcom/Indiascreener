"use client";

/**
 * Web push opt-in -- BUILD_PLAN_V2 Prompt 20.
 *
 * Renders nothing when push genuinely can't work here: no
 * Notifications/PushManager API (unsupported browser), or the backend
 * has no VAPID keypair configured (push.py's is_configured() gate,
 * mirrored client-side by GET /push/vapid-public-key returning null).
 * A toggle that's always visible but silently fails to do anything on
 * click would be worse than not showing it.
 *
 * Note for local development: `ServiceWorkerRegistration.tsx` only
 * registers `/sw.js` in a production build (a deliberate Prompt 12
 * choice -- a stale dev-mode service worker caching old bundles is a
 * worse problem than not having offline support locally). Subscribing
 * needs a real registered service worker, so this toggle has nothing
 * to attach to in `next dev` -- expected, not a bug in this component.
 *
 * The VAPID public key arrives base64url-encoded (the standard Web
 * Push format); `pushManager.subscribe` needs it as a raw
 * Uint8Array -- `urlBase64ToUint8Array` is the standard, widely-used
 * conversion for exactly this handoff.
 */

import { useCallback, useEffect, useState } from "react";

import { useSession } from "./SessionProvider";
import { fetchVapidPublicKey, subscribeToPush, unsubscribeFromPush } from "@/lib/session";

function urlBase64ToUint8Array(base64Url: string): Uint8Array {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

type Status = "checking" | "unsupported" | "unconfigured" | "off" | "on" | "working";

export function PushSubscriptionToggle() {
  const { status: sessionStatus } = useSession();
  const [status, setStatus] = useState<Status>("checking");
  const [error, setError] = useState<string | null>(null);

  const checkStatus = useCallback(async (): Promise<Status> => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return "unsupported";
    }
    const { vapid_public_key: vapidPublicKey } = await fetchVapidPublicKey();
    if (!vapidPublicKey) return "unconfigured";

    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return "off";
    const existing = await registration.pushManager.getSubscription();
    return existing ? "on" : "off";
  }, []);

  useEffect(() => {
    if (sessionStatus !== "signed-in") return;
    let cancelled = false;
    void checkStatus()
      .then((next) => {
        if (!cancelled) setStatus(next);
      })
      .catch(() => {
        if (!cancelled) setStatus("unsupported");
      });
    return () => {
      cancelled = true;
    };
  }, [sessionStatus, checkStatus]);

  async function handleSubscribe() {
    setError(null);
    setStatus("working");
    try {
      const { vapid_public_key: vapidPublicKey } = await fetchVapidPublicKey();
      if (!vapidPublicKey) {
        setStatus("unconfigured");
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error("Browser returned an incomplete push subscription");
      }
      await subscribeToPush({
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      });
      setStatus("on");
    } catch {
      // Most commonly: the user denied the permission prompt. Stated
      // plainly rather than guessing which of several possible causes
      // applies.
      setError("Couldn't enable push notifications -- check your browser's notification permission for this site.");
      setStatus("off");
    }
  }

  async function handleUnsubscribe() {
    setError(null);
    setStatus("working");
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await unsubscribeFromPush(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setStatus("off");
    } catch {
      setError("Couldn't turn off push notifications -- please try again.");
      setStatus("on");
    }
  }

  if (sessionStatus !== "signed-in") return null;
  if (status === "checking" || status === "unsupported" || status === "unconfigured") return null;

  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center gap-2 text-body text-text-primary">
        <input
          type="checkbox"
          checked={status === "on"}
          disabled={status === "working"}
          onChange={(e) => (e.target.checked ? handleSubscribe() : handleUnsubscribe())}
          className="accent-accent"
        />
        Push notifications on this device
      </label>
      {error ? <p className="text-label text-loss">{error}</p> : null}
    </div>
  );
}
