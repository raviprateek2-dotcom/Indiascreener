"use client";

import React from "react";
import Link from "next/link";

import { TheScreenerMark } from "./TheScreenerMark";

interface TheScreenerLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showWordmark?: boolean;
  className?: string;
}

export function TheScreenerLogo({
  size = "md",
  showWordmark = true,
  className = "",
}: TheScreenerLogoProps) {
  const pixelSizes = {
    sm: { icon: 26, text: "text-base", sub: "text-[9px]" },
    md: { icon: 34, text: "text-lg", sub: "text-[10px]" },
    lg: { icon: 44, text: "text-xl", sub: "text-xs" },
    xl: { icon: 60, text: "text-2xl sm:text-3xl", sub: "text-xs sm:text-sm" },
  };

  const dim = pixelSizes[size] || pixelSizes.md;

  return (
    <Link
      href="/"
      className={`group inline-flex items-center gap-2.5 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg transition-transform hover:scale-[1.02] active:scale-[0.98] ${className}`}
      aria-label="TheScreener — Home"
    >
      {/* 5D Holographic Carved Spherical Glowing Icon (shared with BrandLoader) */}
      <TheScreenerMark sizePx={dim.icon} />

      {/* Wordmark Typography */}
      {showWordmark && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center">
            <span
              className={`font-display font-black tracking-tight text-text-primary ${dim.text}`}
            >
              The<span className="text-accent font-black">Screener</span>
            </span>
            <span className="ml-1 flex h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
          </div>
          <span
            className={`font-mono font-bold tracking-widest text-text-secondary uppercase ${dim.sub}`}
          >
            Terminal 2.0
          </span>
        </div>
      )}
    </Link>
  );
}
