/**
 * Learn article — BUILD_PLAN.md Prompt 8 Slice D.
 *
 * Server-rendered from HTML that arrives already sanitised:
 * GET /learn/articles/{slug} returns markdown rendered and cleaned
 * through app/services/sanitize.py's allow-list bleach renderer
 * (backend/tests exercise that path, not this component). This is the
 * one other place in this codebase that uses dangerouslySetInnerHTML —
 * see layout.tsx's themeInitScript for the only other instance — and
 * the same rule applies: only ever render HTML from this specific
 * endpoint, never markdown or HTML from anywhere else, and never accept
 * this shape from user input.
 *
 * Carries the disclaimer unconditionally, not just on articles that
 * name a specific signal (candlestick patterns, RSI thresholds, etc.) —
 * decided per docs/PROMPT8_PLAN.md's open question 3: cheaper than a
 * per-article judgement call, and the failure direction of guessing
 * wrong (omitting it on an article that turns out to be signal-adjacent)
 * is asymmetric.
 *
 * Does not call POST /learn/progress. Recording a view needs a
 * client-side call on an otherwise fully server-rendered page, and
 * nothing in Slice D's scope (docs/PROMPT8_PLAN.md) asks for it — left
 * out deliberately rather than added silently. GET /learn/progress
 * exists and is tested on the backend for whenever that's scoped in.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Disclaimer } from "@/components/Disclaimer";
import { fetchArticleDetail } from "@/lib/api";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await fetchArticleDetail(slug);
  if (!article) return { title: "Article not found · IndiScreener" };

  return {
    title: `${article.title} · IndiScreener`,
    description: `${article.title} — informational and educational only, not investment advice.`,
  };
}

export default async function LearnArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const article = await fetchArticleDetail(slug);

  if (!article) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-10 lg:px-8 lg:py-14">
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        {article.category ? (
          <span className="text-label uppercase text-text-secondary">{article.category}</span>
        ) : null}
        <h1 className="font-display text-section-heading text-text-primary">
          {article.title}
        </h1>
      </header>

      {/* eslint-disable-next-line react/no-danger -- see file header:
          sanitised server-side by app/services/sanitize.py, never raw
          markdown or unsanitised HTML. */}
      <div className="learn-article" dangerouslySetInnerHTML={{ __html: article.html }} />

      <Disclaimer />
    </main>
  );
}
