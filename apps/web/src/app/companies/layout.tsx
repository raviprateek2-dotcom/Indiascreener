import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Companies Directory",
  alternates: { canonical: "/companies" },
};

export default function CompaniesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
