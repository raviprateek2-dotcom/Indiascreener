import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Research Blog",
  alternates: { canonical: "/blog" },
};

export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
