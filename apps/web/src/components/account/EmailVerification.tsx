"use client";

import { useEffect, useState } from "react";

type VerificationState = "loading" | "unavailable" | "unverified" | "verified";

export function EmailVerification({ token }: { token: string }) {
  const [state, setState] = useState<VerificationState>("loading");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    setEmail("");
    setCode("");
    setMessage("");
    void (async () => {
      try {
        const response = await fetch("/api/v1/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json();
        if (
          !response.ok ||
          typeof data.user?.emailVerified !== "boolean" ||
          typeof data.user.email !== "string"
        ) {
          throw new Error("Verification status unavailable");
        }
        if (!controller.signal.aborted) {
          setEmail(data.user.email);
          setState(data.user.emailVerified ? "verified" : "unverified");
        }
      } catch {
        if (!controller.signal.aborted) setState("unavailable");
      }
    })();
    return () => controller.abort();
  }, [token]);

  async function submit(action: "request" | "verify") {
    if (busy || state !== "unverified") return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/v1/auth/otp/${action}`, {
        method: "POST",
        cache: "no-store",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          action === "verify"
            ? { destination: email, code }
            : { destination: email },
        ),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(
          typeof data.error === "string"
            ? data.error
            : "Verification service unavailable; try again later.",
        );
        return;
      }
      if (action === "request" && data.accepted === true) {
        setMessage(
          "The email provider accepted the code for delivery. Check your inbox and spam folder; the code expires in 5 minutes.",
        );
      } else if (
        (action === "verify" &&
          data.verified === true &&
          data.user?.emailVerified === true &&
          data.user.email === email) ||
        (action === "request" && data.alreadyVerified === true)
      ) {
        setState("verified");
        setCode("");
        setMessage("Your account email is verified.");
      } else {
        setMessage("The verification result could not be confirmed.");
      }
    } catch {
      setMessage("Verification service unavailable; try again later.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Account email verification"
      style={{
        borderTop: "1px solid var(--border)",
        marginTop: 14,
        paddingTop: 14,
        display: "grid",
        gap: 8,
      }}
    >
      <strong style={{ fontSize: 14 }}>Email verification</strong>
      {state === "loading" && (
        <span style={{ fontSize: 13 }}>Checking email verification…</span>
      )}
      {state === "unavailable" && (
        <span style={{ fontSize: 13 }}>
          Verification status unavailable. Reopen the account page to retry.
        </span>
      )}
      {state === "verified" && (
        <span style={{ fontSize: 13, color: "var(--positive)" }}>
          Verified email: {email}
        </span>
      )}
      {state === "unverified" && (
        <>
          <span style={{ fontSize: 13, color: "var(--muted)" }}>
            Email ownership is not verified. Your existing account access
            remains available.
          </span>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
            }}
          >
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => void submit("request")}
            >
              Send verification code
            </button>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void submit("verify");
              }}
              style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
            >
              <input
                aria-label="Six-digit email verification code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) =>
                  setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                disabled={busy}
                placeholder="6-digit code"
                style={{
                  width: 128,
                  padding: "6px 8px",
                  border: "1px solid var(--border)",
                  borderRadius: 5,
                  background: "var(--bg)",
                  color: "var(--text)",
                }}
              />
              <button
                type="submit"
                className="btn btn-sm btn-primary"
                disabled={busy || !/^\d{6}$/.test(code)}
              >
                Verify email
              </button>
            </form>
          </div>
        </>
      )}
      {message && (
        <p role="status" style={{ margin: 0, fontSize: 13 }}>
          {message}
        </p>
      )}
    </section>
  );
}
