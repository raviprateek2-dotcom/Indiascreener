import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Market News & Filings",
  alternates: { canonical: "/news" },
};

export default function NewsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
