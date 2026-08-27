/* eslint-disable no-restricted-syntax -- Holographic SVG 5D sphere requires explicit hex stops */
"use client";

import React from "react";
import Link from "next/link";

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
      {/* 5D Holographic Carved Spherical Glowing Icon */}
      <div
        className="relative shrink-0 flex items-center justify-center"
        style={{ width: dim.icon, height: dim.icon }}
      >
        {/* Ambient Chromatic Glow Filter (5-Color Multi-Radial Dispersion) */}
        <div
          className="absolute inset-0 rounded-full blur-md opacity-70 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at 30% 30%, #10B981 0%, #06B6D4 30%, #F59E0B 60%, #8B5CF6 85%, transparent 100%)",
          }}
        />

        <svg
          viewBox="0 0 100 100"
          className="relative w-full h-full drop-shadow-md transition-transform duration-700 ease-out group-hover:rotate-12"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* 5D Multi-Stop Iridescent Holographic Gradients */}
            <radialGradient id="sphereCoreGlow" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="25%" stopColor="#06B6D4" stopOpacity="0.85" />
              <stop offset="55%" stopColor="#10B981" stopOpacity="0.75" />
              <stop offset="78%" stopColor="#F59E0B" stopOpacity="0.80" />
              <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.90" />
            </radialGradient>

            <linearGradient id="orbitalRingA" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="50%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>

            <linearGradient id="orbitalRingB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="50%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#6366F1" />
            </linearGradient>

            <linearGradient id="facetHighlight" x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* 1. Outer Quantum Orbital Rings (5D Hyper-Dimensional Trajectory) */}
          <ellipse
            cx="50"
            cy="50"
            rx="45"
            ry="18"
            transform="rotate(-28 50 50)"
            stroke="url(#orbitalRingA)"
            strokeWidth="1.75"
            strokeDasharray="5 3 2 3"
            className="opacity-75 group-hover:opacity-100 transition-opacity"
          />
          <ellipse
            cx="50"
            cy="50"
            rx="45"
            ry="18"
            transform="rotate(35 50 50)"
            stroke="url(#orbitalRingB)"
            strokeWidth="1.5"
            strokeDasharray="4 2 1 2"
            className="opacity-70 group-hover:opacity-95 transition-opacity"
          />

          {/* 2. Quantum Particle Anchors along Orbital Ring */}
          <circle cx="14" cy="34" r="2.2" fill="#06B6D4" className="animate-pulse" />
          <circle cx="86" cy="66" r="2.5" fill="#F59E0B" className="animate-pulse" />
          <circle cx="78" cy="28" r="1.8" fill="#10B981" />
          <circle cx="22" cy="72" r="2.0" fill="#8B5CF6" />

          {/* 3. Base Carved Spherical Core */}
          <circle
            cx="50"
            cy="50"
            r="32"
            fill="url(#sphereCoreGlow)"
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="1"
          />

          {/* 4. Carved Geometric Latitudinal & Longitudinal Refraction Ribs */}
          {/* Central Vertical Latitude */}
          <path
            d="M 50 18 A 32 32 0 0 1 50 82 A 18 32 0 0 1 50 18"
            fill="rgba(6, 182, 212, 0.25)"
            stroke="rgba(255, 255, 255, 0.45)"
            strokeWidth="1"
          />
          {/* East Flank Facet */}
          <path
            d="M 50 18 A 32 32 0 0 1 76 68 L 50 50 Z"
            fill="rgba(245, 158, 11, 0.35)"
            stroke="rgba(255, 255, 255, 0.35)"
            strokeWidth="0.75"
          />
          {/* West Flank Facet */}
          <path
            d="M 50 18 A 32 32 0 0 0 24 68 L 50 50 Z"
            fill="rgba(16, 185, 129, 0.3)"
            stroke="rgba(255, 255, 255, 0.35)"
            strokeWidth="0.75"
          />
          {/* South Prism Facet */}
          <path
            d="M 24 68 Q 50 82 76 68 L 50 50 Z"
            fill="rgba(139, 92, 246, 0.4)"
            stroke="rgba(255, 255, 255, 0.4)"
            strokeWidth="0.75"
          />

          {/* 5. Center Crystalline Quantum Node (Pulsing Diamond Heart) */}
          <polygon
            points="50,38 59,50 50,62 41,50"
            fill="#FFFFFF"
            opacity="0.85"
            className="group-hover:scale-110 transition-transform origin-center"
          />
          <polygon
            points="50,42 56,50 50,58 44,50"
            fill="url(#orbitalRingA)"
            opacity="0.9"
          />

          {/* 6. Specular 5D Apex Flare */}
          <circle cx="38" cy="34" r="5" fill="url(#facetHighlight)" />
          <circle cx="36" cy="32" r="2" fill="#FFFFFF" opacity="0.9" />
        </svg>
      </div>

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
