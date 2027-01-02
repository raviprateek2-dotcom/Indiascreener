import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "System & Data Status",
  alternates: { canonical: "/status" },
};

export default function StatusLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
