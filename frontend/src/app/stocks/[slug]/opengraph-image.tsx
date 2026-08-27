/* eslint-disable no-restricted-syntax -- OG image generator: hex colors required, CSS vars not available */
import { ImageResponse } from "next/og";
import { fetchCompanyDetail } from "@/lib/api";
import { formatIndianCurrencyScaled, formatRatio } from "@/lib/format";
import { parseSymbolFromSlug } from "@/lib/slugify";

// Route segment config
export const runtime = "edge";

// Image metadata
export const alt = "TheScreener Stock Details";
export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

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
            TheScreener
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
          }}
        >
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 64, fontWeight: 900, color: "white", letterSpacing: "-0.02em" }}>
                {name}
              </div>
              <div style={{ fontSize: 28, color: "#94A3B8", marginTop: "8px", fontWeight: 600 }}>
                {symbol} · {industry || "Indian Equity"}
              </div>
            </div>
            
            {snapshot.cmp && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                <div style={{ fontSize: 56, fontWeight: 900, color: "#F0B429" }}>
                  ₹{snapshot.cmp.toLocaleString("en-IN")}
                </div>
                {snapshot.day_change_pct !== null && (
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 700,
                      color: snapshot.day_change_pct >= 0 ? "#10B981" : "#EF4444",
                      marginTop: "4px",
                    }}
                  >
                    {snapshot.day_change_pct >= 0 ? "+" : ""}
                    {snapshot.day_change_pct.toFixed(2)}%
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Grid Stats */}
          <div style={{ display: "flex", gap: "32px", marginTop: "40px" }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                background: "rgba(30, 41, 59, 0.5)",
                border: "1px solid #334155",
                borderRadius: "16px",
                padding: "24px 32px",
                flex: 1,
              }}
            >
              <div style={{ fontSize: 20, color: "#94A3B8", textTransform: "uppercase", fontWeight: 700 }}>
                Market Cap
              </div>
              <div style={{ fontSize: 36, fontWeight: 800, color: "white", marginTop: "8px" }}>
                {formatIndianCurrencyScaled(snapshot.market_cap)}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                background: "rgba(30, 41, 59, 0.5)",
                border: "1px solid #334155",
                borderRadius: "16px",
                padding: "24px 32px",
                flex: 1,
              }}
            >
              <div style={{ fontSize: 20, color: "#94A3B8", textTransform: "uppercase", fontWeight: 700 }}>
                P/E Ratio
              </div>
              <div style={{ fontSize: 36, fontWeight: 800, color: "white", marginTop: "8px" }}>
                {formatRatio(snapshot.pe)}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                background: "rgba(30, 41, 59, 0.5)",
                border: "1px solid #334155",
                borderRadius: "16px",
                padding: "24px 32px",
                flex: 1,
              }}
            >
              <div style={{ fontSize: 20, color: "#94A3B8", textTransform: "uppercase", fontWeight: 700 }}>
                ROE
              </div>
              <div style={{ fontSize: 36, fontWeight: 800, color: "white", marginTop: "8px" }}>
                {snapshot.roe !== null ? `${snapshot.roe.toFixed(1)}%` : "—"}
              </div>
            </div>
          </div>

          {/* Footer branding */}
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
              TheScreener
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
          TheScreener
        </div>
      ),
      { ...size }
    );
  }
}
