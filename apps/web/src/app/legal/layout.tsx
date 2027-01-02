import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Legal, DPDP & Compliance",
  alternates: { canonical: "/legal" },
};

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
