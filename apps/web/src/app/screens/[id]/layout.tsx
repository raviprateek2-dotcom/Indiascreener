import type { Metadata } from "next";
import React from "react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Saved Screen #${id}`,
    alternates: { canonical: `/screens/${encodeURIComponent(id)}` },
  };
}

export default function ScreenIdLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
