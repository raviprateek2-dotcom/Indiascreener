import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Markets & Breadth",
  alternates: { canonical: "/markets" },
};

export default function MarketsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
