/**
 * Company news — BUILD_PLAN.md Prompt 5, section 7.
 *
 * Editorial layout: this is prose, not data, so it gets the reading
 * treatment rather than the spreadsheet treatment.
 *
 * Two things this deliberately does not do:
 *
 * 1. **No sentiment scoring, ranking, or "impact" labelling.** Headlines
 *    are shown as published, newest first. Telling a user which news is
 *    bullish is exactly the line this tool doesn't cross.
 * 2. **No summarising or rewriting of headlines.** The title and summary
 *    are rendered as the source wrote them, with attribution and a link
 *    out. Rewriting someone else's reporting and presenting it as our
 *    own would be both a copyright problem and a fidelity one.
 *
 * External links carry `rel="noopener noreferrer"` — `noopener` is a
 * real security measure (it denies the opened page a handle back to
 * this window), not boilerplate.
 */

import { formatDate } from "@/lib/format";
import type { NewsArticle } from "@/lib/types";

function isAbsoluteUrl(url: string): boolean {
  return url.startsWith("http://") || url.startsWith("https://");
}

function Headline({ article }: { article: NewsArticle }) {
  const hasLink = article.source_url && isAbsoluteUrl(article.source_url);
  const title = hasLink ? (
    <a
      href={article.source_url ?? undefined}
      target="_blank"
      rel="noopener noreferrer"
      className="text-card-heading text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
    >
      {article.title}
    </a>
  ) : (
    <span className="text-card-heading text-text-primary">{article.title}</span>
  );

  return (
    <li className="flex flex-col gap-1.5 border-b border-border/40 py-4 last:border-b-0">
      <div className="flex flex-wrap items-baseline gap-x-3 text-label uppercase text-text-secondary">
        <time dateTime={article.published_at} className="tabular-nums">
          {formatDate(article.published_at)}
        </time>
        {article.source_name ? <span>{article.source_name}</span> : null}
      </div>
      {title}
      {article.summary ? (
        <p className="text-body text-text-secondary">{article.summary}</p>
      ) : null}
    </li>
  );
}

export function NewsFeed({ news }: { news: NewsArticle[] }) {
  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="news-heading">
      <h2 id="news-heading" className="font-display text-section-heading text-text-primary">
        News
      </h2>

      {news.length === 0 ? (
        <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
          No news has been ingested for this company yet.
        </p>
      ) : (
        <ul className="flex flex-col">
          {news.map((article, idx) => (
            <Headline
              key={`${article.published_at}-${article.title}-${idx}`}
              article={article}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
