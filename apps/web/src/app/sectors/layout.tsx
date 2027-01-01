import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Sectors",
  alternates: { canonical: "/sectors" },
};

export default function SectorsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
