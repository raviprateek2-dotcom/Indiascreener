import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Methodology & Formulas",
  alternates: { canonical: "/methodology" },
};

export default function MethodologyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
