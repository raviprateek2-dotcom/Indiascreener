import type { Metadata } from "next";
import React from "react";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Community Thread #${id}`,
    alternates: { canonical: `/community/${encodeURIComponent(id)}` },
  };
}

export default function CommunityThreadLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
