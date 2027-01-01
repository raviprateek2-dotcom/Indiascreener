import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Community Insights",
  alternates: { canonical: "/community" },
};

export default function CommunityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
