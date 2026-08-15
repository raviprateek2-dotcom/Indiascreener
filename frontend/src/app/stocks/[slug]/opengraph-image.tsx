/* eslint-disable no-restricted-syntax -- OG image generator: hex colors required, CSS vars not available */
import { ImageResponse } from "next/og";
import { fetchCompanyDetail } from "@/lib/api";
import { formatIndianCurrencyScaled, formatRatio } from "@/lib/format";

// Route segment config
export const runtime = "edge";

// Image metadata
export const alt = "IndiScreener Stock Details";
export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

function parseSymbolFromSlug(slug: string): string {
  return slug.split("-")[0].toUpperCase();
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const symbol = parseSymbolFromSlug(slug);
  
  try {
    const company = await fetchCompanyDetail(symbol);

    if (!company) {
      return new ImageResponse(
        (
          <div
            style={{
              fontSize: 64,
              background: "#1E1E1E",
              color: "white",
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            IndiScreener
          </div>
        ),
        { ...size }
      );
    }

    const {
      name,
      industry,
      snapshot,
    } = company;

    return new ImageResponse(
      (
        <div
          style={{
            background: "linear-gradient(to bottom right, #0F172A, #020617)",
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "80px",
            fontFamily: "sans-serif",
            color: "white",
          }}
        >
          {/* Header */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
              <div
                style={{
                  fontSize: 84,
                  fontWeight: 800,
                  color: "#F0B429", // Indiscreener Gold
                  lineHeight: 1,
                }}
              >
                {company.symbol}
              </div>
              <div
                style={{
                  fontSize: 32,
                  color: "#94A3B8",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                }}
              >
                {industry}
              </div>
            </div>
            <div
              style={{
                fontSize: 48,
                fontWeight: 600,
                color: "#F8FAFC",
                maxWidth: "800px",
              }}
            >
              {name}
            </div>
          </div>

          {/* Metrics Grid */}
          <div
            style={{
              display: "flex",
              width: "100%",
              gap: "48px",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <div style={{ fontSize: 24, color: "#94A3B8" }}>Market Cap</div>
              <div style={{ fontSize: 48, fontWeight: 700, color: "white" }}>
                {snapshot.market_cap ? formatIndianCurrencyScaled(snapshot.market_cap) : "-"}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <div style={{ fontSize: 24, color: "#94A3B8" }}>Price</div>
              <div style={{ fontSize: 48, fontWeight: 700, color: "white" }}>
                {snapshot.cmp ? `₹${snapshot.cmp.toFixed(2)}` : "-"}
              </div>
            </div>

            {snapshot.pe && (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ fontSize: 24, color: "#94A3B8" }}>P/E Ratio</div>
                <div style={{ fontSize: 48, fontWeight: 700, color: "white" }}>
                  {formatRatio(snapshot.pe, 1)}
                </div>
              </div>
            )}
          </div>

          {/* Footer Branding */}
          <div
            style={{
              display: "flex",
              width: "100%",
              justifyContent: "space-between",
              alignItems: "flex-end",
              borderTop: "2px solid #1E293B",
              paddingTop: "32px",
            }}
          >
            <div style={{ fontSize: 32, fontWeight: 800, color: "white" }}>
              IndiScreener
            </div>
            <div style={{ fontSize: 24, color: "#64748B" }}>
              Informational only — not investment advice.
            </div>
          </div>
        </div>
      ),
      { ...size }
    );
  } catch (_error) {
    return new ImageResponse(
      (
        <div
          style={{
            fontSize: 64,
            background: "#1E1E1E",
            color: "white",
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          IndiScreener
        </div>
      ),
      { ...size }
    );
  }
}
