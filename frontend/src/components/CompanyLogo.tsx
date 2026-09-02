"use client";

import { useCallback, useState } from "react";

const AVATAR_COUNT = 12;

function avatarIndexForSymbol(symbol: string): number {
  let hash = 0;
  for (let i = 0; i < symbol.length; i++) {
    hash = symbol.charCodeAt(i) + ((hash << 5) - hash);
  }
  return (Math.abs(hash) % AVATAR_COUNT) + 1;
}

function initials(symbol: string): string {
  const clean = symbol.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase();
  return clean || "EQ";
}

export function CompanyLogo({
  symbol,
  name,
  size = 32,
  className = "",
  ariaHidden = false,
}: {
  symbol: string;
  name?: string;
  size?: number;
  className?: string;
  ariaHidden?: boolean;
}) {
  const [tier, setTier] = useState<1 | 2 | 3>(1);
  const cleanSymbol = symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const alt = ariaHidden ? "" : name ? `${name} logo` : `${cleanSymbol} logo`;
  const fontSize = Math.max(9, Math.round(size * 0.38));

  const imgRef = useCallback(
    (node: HTMLImageElement | null) => {
      if (node && node.complete && node.naturalWidth === 0) {
        setTier((curr) => (curr === 1 ? 2 : 3));
      }
    },
    [],
  );

  const handleError = () => {
    setTier((curr) => (curr === 1 ? 2 : 3));
  };

  if (tier === 3 || !cleanSymbol) {
    return (
      <span
        className={[
          "inline-flex shrink-0 items-center justify-center rounded-lg font-bold text-white shadow-2xs select-none",
          className,
        ].join(" ")}
        style={{
          width: size,
          height: size,
          backgroundColor: `rgb(var(--color-avatar-${avatarIndexForSymbol(cleanSymbol || "EQ")}))`,
          fontSize,
          lineHeight: 1,
        }}
        aria-label={ariaHidden ? undefined : alt}
        aria-hidden={ariaHidden ? "true" : undefined}
        role={ariaHidden ? "presentation" : "img"}
      >
        {initials(cleanSymbol)}
      </span>
    );
  }

  const src =
    tier === 1
      ? `/api/backend/logos/${cleanSymbol}.png`
      : `https://assets-netstorage.groww.in/stock-assets/logos/GSTK${cleanSymbol}.png`;

  return (
    <span
      className={[
        "inline-flex shrink-0 items-center justify-center rounded-lg bg-white/95 dark:bg-surface-elevated border border-border/60 p-0.5 shadow-2xs overflow-hidden",
        className,
      ].join(" ")}
      style={{ width: size, height: size }}
      aria-hidden={ariaHidden ? "true" : undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- custom multi-tier fallback with synchronous naturalWidth inspection */}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-contain rounded-sm"
        onError={handleError}
      />
    </span>
  );
}
