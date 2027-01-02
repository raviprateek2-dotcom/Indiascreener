import type { Metadata } from "next";
import React from "react";
import { StructuredData } from "@/components/StructuredData";

export const metadata: Metadata = {
  title: "Pricing & Entitlements",
  alternates: { canonical: "/pricing" },
};

export default function PricingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <StructuredData
        path="/pricing"
        name="Pricing & Entitlements"
        kind="WebPage"
      />
      {children}
    </>
  );
}
