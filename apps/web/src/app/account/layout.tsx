import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Account & API Keys",
  alternates: { canonical: "/account" },
};

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
