import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Stock Screener",
  alternates: { canonical: "/screens" },
};

export default function ScreensLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
