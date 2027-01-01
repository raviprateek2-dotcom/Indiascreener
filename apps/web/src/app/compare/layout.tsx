import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Peer Comparison",
  alternates: { canonical: "/compare" },
};

export default function CompareLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
