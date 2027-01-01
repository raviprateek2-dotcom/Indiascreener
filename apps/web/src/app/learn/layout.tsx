import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Learn & Case Studies",
  alternates: { canonical: "/learn" },
};

export default function LearnLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
