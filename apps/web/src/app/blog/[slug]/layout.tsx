import type { Metadata } from "next";
import React from "react";
import { RESEARCH_ARTICLES } from "@/content/articles";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const art = RESEARCH_ARTICLES.find((a) => a.slug === slug);
  if (art) {
    return {
      title: `${art.title} | Indiscreener Research`,
      description: art.summary,
      openGraph: {
        title: art.title,
        description: art.summary,
      },
    };
  }
  return {
    title: `Research Pulse: ${slug} | Indiscreener`,
    description:
      "Daily NSE/BSE market mood, breadth, and pictorial equity research playbooks.",
  };
}

export default function BlogSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
