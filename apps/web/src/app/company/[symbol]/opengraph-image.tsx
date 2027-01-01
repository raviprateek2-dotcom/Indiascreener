import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "IndiScreener Company Fundamentals";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  const cleanSym = decodeURIComponent(symbol).toUpperCase().slice(0, 20);
  const apiBase =
    process.env.NEXT_PUBLIC_API_BASE || "https://indiscreener.vercel.app";

  let name = cleanSym;
  let sector = "Indian Listed Equity";
  let price = "—";
  let mcap = "—";
  let pe = "—";
  let roe = "—";

  try {
    const res = await fetch(
      `${apiBase}/api/v1/companies/${encodeURIComponent(cleanSym)}`,
      {
        next: { revalidate: 300 },
      },
    );
    if (res.ok) {
      const data = (await res.json()) as {
        company?: {
          name?: string;
          sector?: string;
          current_price?: number;
          market_cap?: number;
        };
        ratios?: { pe_ratio?: number; roe?: number };
      };
      if (data.company?.name) name = data.company.name;
      if (data.company?.sector) sector = data.company.sector;
      if (data.company?.current_price != null)
        price = `₹${Number(data.company.current_price).toLocaleString("en-IN")}`;
      if (data.company?.market_cap != null)
        mcap = `₹${Math.round(Number(data.company.market_cap)).toLocaleString("en-IN")} Cr`;
      if (data.ratios?.pe_ratio != null)
        pe = Number(data.ratios.pe_ratio).toFixed(1);
      if (data.ratios?.roe != null)
        roe = `${Number(data.ratios.roe).toFixed(1)}%`;
    }
  } catch {
    // fallback to symbol-only card
  }

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "linear-gradient(135deg, #0b1220 0%, #111a2e 100%)",
        color: "#f8fafc",
        padding: "56px 64px",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div
          style={{
            fontSize: 28,
            fontWeight: 700,
            color: "#38bdf8",
            letterSpacing: 1,
          }}
        >
          INDISCREENER
        </div>
        <div style={{ fontSize: 22, color: "#94a3b8" }}>{sector}</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ fontSize: 34, fontWeight: 700, color: "#38bdf8" }}>
          {cleanSym}
        </div>
        <div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1.1 }}>
          {name}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 48,
          borderTop: "1px solid rgba(148,163,184,0.25)",
          paddingTop: 28,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 18, color: "#94a3b8" }}>Price</span>
          <span style={{ fontSize: 32, fontWeight: 700 }}>{price}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 18, color: "#94a3b8" }}>Market Cap</span>
          <span style={{ fontSize: 32, fontWeight: 700 }}>{mcap}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 18, color: "#94a3b8" }}>P/E</span>
          <span style={{ fontSize: 32, fontWeight: 700 }}>{pe}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span style={{ fontSize: 18, color: "#94a3b8" }}>ROE</span>
          <span style={{ fontSize: 32, fontWeight: 700 }}>{roe}</span>
        </div>
      </div>
    </div>,
    { ...size },
  );
}
