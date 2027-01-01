"use client";

import React from "react";
import Link from "next/link";
import { Card, PageHeroBand } from "@/components/Primitives";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      className="container"
      style={{ paddingTop: 28, paddingBottom: 60, maxWidth: 780 }}
    >
      <PageHeroBand
        title="Something went wrong"
        subtitle="An unexpected client error occurred while rendering this view."
        pills={["IndiScreener Recovery"]}
        motif="shield"
      />
      <Card surface>
        <p
          style={{
            margin: "0 0 14px",
            fontSize: 13,
            color: "var(--text-secondary)",
          }}
        >
          {error?.message || "Unexpected error"}
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => reset()}
          >
            Try Again
          </button>
          <Link
            href="/"
            className="btn btn-sm"
            style={{ textDecoration: "none" }}
          >
            Return Home
          </Link>
        </div>
      </Card>
    </div>
  );
}
