import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Design System",
  alternates: { canonical: "/design" },
};

export default function DesignLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
