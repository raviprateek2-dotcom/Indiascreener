"use client";

import { useMemo } from "react";

import { useThemeColors } from "@/lib/useThemeColors";

interface NavPoint {
  date: string;
  nav: number;
}

const PAD = { top: 12, right: 8, bottom: 20, left: 8 };
// Stable reference — a new array each render would re-run useThemeColors's
// effect and loop.
const CHART_TOKENS = ["--color-gain-strong", "--color-loss-strong"] as const;

/**
 * Dependency-free SVG NAV curve. A baseline at the starting value separates
 * gains (green fill) from the run, and the line colour reflects whether the
 * strategy ended up or down.
 */
export function BacktestChart({ data, height = 200 }: { data: NavPoint[]; height?: number }) {
  const W = 720;
  const H = height;
  

  const { line, area, up, first, last, min, max } = useMemo(() => {
    if (data.length < 2) {
      return { line: "", area: "", up: true, first: 0, last: 0, min: 0, max: 0 };
    }
    const navs = data.map((d) => d.nav);
    const mn = Math.min(...navs);
    const mx = Math.max(...navs);
    const span = mx - mn || 1;
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const x = (i: number) => PAD.left + (i / (data.length - 1)) * innerW;
    const y = (v: number) => PAD.top + (1 - (v - mn) / span) * innerH;

    const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.nav).toFixed(1)}`);
    const l = `M${pts.join(" L")}`;
    const a = `${l} L${x(data.length - 1).toFixed(1)},${(H - PAD.bottom).toFixed(1)} L${x(0).toFixed(1)},${(H - PAD.bottom).toFixed(1)} Z`;
    return {
      line: l,
      area: a,
      up: navs[navs.length - 1] >= navs[0],
      first: navs[0],
      last: navs[navs.length - 1],
      min: mn,
      max: mx,
    };
  }, [data, H]);

  const colors = useThemeColors(CHART_TOKENS);

  if (data.length < 2) {
    return <p className="text-xs text-text-secondary">Not enough data to chart.</p>;
  }

  const stroke = up ? colors["--color-gain-strong"] : colors["--color-loss-strong"];
  const gid = `bt-grad-${up ? "up" : "dn"}`;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full min-w-[320px]"
        role="img"
        aria-label={`Backtest NAV curve from ₹${first.toLocaleString("en-IN")} to ₹${last.toLocaleString("en-IN")}`}
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gid})`} />
        <path d={line} fill="none" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" />
      </svg>
      <div className="flex justify-between px-1 font-mono text-[10px] text-text-secondary/70 tabular-nums">
        <span>{data[0].date}</span>
        <span>peak ₹{Math.round(max).toLocaleString("en-IN")} · trough ₹{Math.round(min).toLocaleString("en-IN")}</span>
        <span>{data[data.length - 1].date}</span>
      </div>
    </div>
  );
}
