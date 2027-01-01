"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/Primitives";
import { replaceBrowserSession } from "@/lib/browserSession";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (mode === "forgot") {
      setError(
        "Password recovery email delivery is not enabled in this preview environment. Please sign in with your existing credentials or create a new account.",
      );
      return;
    }
    setLoading(true);
    try {
      const endpoint =
        mode === "login" ? "/api/v1/auth/login" : "/api/v1/auth/register";
      const body =
        mode === "login" ? { email, password } : { email, password, fullName };
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = (await r.json()) as Record<string, any>;
      if (!r.ok) {
        setError(j.error || "Authentication failed.");
      } else {
        if (typeof j.token !== "string" || !j.token)
          throw new Error("Authentication response missing session token.");
        replaceBrowserSession(j.token);
        const params = new URLSearchParams(window.location.search);
        const rawRedirect = params.get("redirect") || "/watchlist";
        const safeRedirect =
          rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
            ? rawRedirect
            : "/watchlist";
        router.push(safeRedirect);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="container"
      style={{ paddingTop: 32, paddingBottom: 60, maxWidth: 960 }}
    >
      <div className="grid-2" style={{ alignItems: "stretch" }}>
        <div
          className="page-hero-band"
          style={{
            marginBottom: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <span
              className="page-hero-pill"
              style={{ display: "inline-block", marginBottom: 14 }}
            >
              NSE &amp; BSE Research Terminal
            </span>
            <h2
              className="serif-title"
              style={{ color: "#FFFFFF", fontSize: 28, margin: "0 0 10px" }}
            >
              Audit-grade Indian equity research in one place.
            </h2>
            <p
              style={{
                color: "#E2E8F0",
                fontSize: 14,
                lineHeight: 1.6,
                margin: 0,
              }}
            >
              Sync custom watchlists, receive daily screen alert digests,
              generate scoped Quant API keys, and participate in the moderated
              fundamental forum.
            </p>
          </div>
          <div className="page-hero-pills" style={{ marginTop: 24 }}>
            <span className="page-hero-pill">4,972 Equities</span>
            <span className="page-hero-pill">10Y XBRL History</span>
            <span className="page-hero-pill">DPDP Act §11–12</span>
          </div>
        </div>

        <Card>
          <h1
            className="serif-title"
            style={{ margin: "0 0 8px", fontSize: 28 }}
          >
            {mode === "login"
              ? "Sign In to Indiscreener"
              : mode === "register"
                ? "Create Free Account"
                : "Reset Password"}
          </h1>
          <p
            style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 18px" }}
          >
            Access AI research threads, personal watchlists, and alert
            preferences.
          </p>

          <div
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              marginBottom: 16,
            }}
          >
            <button
              type="button"
              className={`btn-chip ${mode === "login" ? "active" : ""}`}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`btn-chip ${mode === "register" ? "active" : ""}`}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              Register
            </button>
            <button
              type="button"
              className={`btn-chip ${mode === "forgot" ? "active" : ""}`}
              onClick={() => {
                setMode("forgot");
                setError("");
              }}
            >
              Forgot password
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
            {mode === "register" && (
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                <span>Full Name</span>
                <input
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  style={{
                    height: 40,
                    padding: "0 12px",
                    border: "1px solid var(--border-strong)",
                    borderRadius: 6,
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                />
              </label>
            )}
            <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{
                  height: 40,
                  padding: "0 12px",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                  background: "var(--bg)",
                  color: "var(--text)",
                }}
              />
            </label>
            {mode !== "forgot" && (
              <label style={{ display: "grid", gap: 4, fontSize: 13 }}>
                <span>Password (min 8 chars)</span>
                <input
                  type="password"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  style={{
                    height: 40,
                    padding: "0 12px",
                    border: "1px solid var(--border-strong)",
                    borderRadius: 6,
                    background: "var(--bg)",
                    color: "var(--text)",
                  }}
                />
              </label>
            )}
            {error && (
              <div
                role="alert"
                aria-live="assertive"
                style={{
                  color: "var(--negative)",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {error}
              </div>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign In"
                  : mode === "register"
                    ? "Create Account"
                    : "Check Recovery Status"}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}
