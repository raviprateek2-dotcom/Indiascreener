import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Watchlist",
  alternates: { canonical: "/watchlist" },
};

export default function WatchlistLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
