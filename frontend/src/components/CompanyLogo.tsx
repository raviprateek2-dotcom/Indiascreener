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
  return symbol.slice(0, 2).toUpperCase();
}

export function CompanyLogo({
  symbol,
  name,
  size = 40,
}: {
  symbol: string;
  name?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const src = `/api/backend/logos/${symbol}.png`;
  const alt = name ? `${name} logo` : `${symbol} logo`;
  const fontSize = Math.round(size * 0.38);

  const imgRef = useCallback(
    (node: HTMLImageElement | null) => {
      if (node && node.complete && node.naturalWidth === 0) {
        setFailed(true);
      }
    },
    [],
  );

  if (failed) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-md font-semibold text-white"
        style={{
          width: size,
          height: size,
          backgroundColor: `rgb(var(--color-avatar-${avatarIndexForSymbol(symbol)}))`,
          fontSize,
          lineHeight: 1,
        }}
        aria-hidden="true"
      >
        {initials(symbol)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- direct img element allows seamless naturalWidth verification and inline error fallback
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      width={size}
      height={size}
      className="shrink-0 rounded-md object-contain"
      onError={() => setFailed(true)}
    />
  );
}
