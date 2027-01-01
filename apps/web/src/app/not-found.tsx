import React from "react";
import Link from "next/link";
import { Card, PageHeroBand, SearchBox } from "@/components/Primitives";

export default function NotFoundPage() {
  return (
    <div
      className="container"
      style={{ paddingTop: 28, paddingBottom: 60, maxWidth: 820 }}
    >
      <PageHeroBand
        title="Page Not Found (404)"
        subtitle="The equity, screen, or research page you requested does not exist or may have moved."
        pills={["4,972 Equities", "13 Sectors", "50+ Playbooks"]}
        motif="filter"
      />
      <Card surface>
        <p
          style={{
            margin: "0 0 14px",
            fontSize: 14,
            color: "var(--text-secondary)",
          }}
        >
          Search any NSE/BSE company below or jump straight to a core hub:
        </p>
        <SearchBox />
        <div
          style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 18 }}
        >
          <Link
            href="/"
            className="btn btn-primary btn-sm"
            style={{ textDecoration: "none" }}
          >
            Home
          </Link>
          <Link
            href="/companies"
            className="btn btn-sm"
            style={{ textDecoration: "none" }}
          >
            Equities Directory
          </Link>
          <Link
            href="/sectors"
            className="btn btn-sm"
            style={{ textDecoration: "none" }}
          >
            Sector Heatmaps
          </Link>
          <Link
            href="/screens"
            className="btn btn-sm"
            style={{ textDecoration: "none" }}
          >
            Formula Screener
          </Link>
          <Link
            href="/blog"
            className="btn btn-sm"
            style={{ textDecoration: "none" }}
          >
            Research Blog
          </Link>
        </div>
      </Card>
    </div>
  );
}
