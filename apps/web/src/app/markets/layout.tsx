import type { Metadata } from "next";
import React from "react";
import { StructuredData } from "@/components/StructuredData";

export const metadata: Metadata = {
  title: "Markets & Breadth",
  alternates: { canonical: "/markets" },
};

export default function MarketsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <StructuredData
        path="/markets"
        name="Markets & Breadth"
        kind="CollectionPage"
      />
      {children}
    </>
  );
}
