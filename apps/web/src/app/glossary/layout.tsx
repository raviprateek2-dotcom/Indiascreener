import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Metric Glossary",
  alternates: { canonical: "/glossary" },
};

export default function GlossaryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
