import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Pricing & Entitlements",
  alternates: { canonical: "/pricing" },
};

export default function PricingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
