/**
 * Market briefing — BUILD_PLAN.md Prompt 7, wired into the home page in
 * Prompt 19. The backend (app/services/market_pulse.py::build_briefing)
 * already existed; this app never actually called it before.
 *
 * Market-wide and company items render as two separate lists rather
 * than one interleaved feed, so the page can label them honestly
 * instead of implying a single ranked order — see build_briefing's own
 * docstring for why "most relevant" would be a judgement about a
 * stock, not a fact about an article, and this product doesn't emit
 * those.
 */

import Link from "next/link";

import { formatDate } from "@/lib/format";
import type { BriefingArticle } from "@/lib/types";

function ArticleRow({ article }: { article: BriefingArticle }) {
  return (
    <li className="flex flex-col gap-1 border-b border-border/40 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-label uppercase text-text-secondary">
          {formatDate(article.published_at)}
        </span>
        {article.source_name ? (
          <span className="text-label uppercase text-text-secondary">
            {article.source_name}
          </span>
        ) : null}
      </div>
      {article.source_url ? (
        <a
          href={article.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-body text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
        >
          {article.title}
        </a>
      ) : (
        <span className="text-body text-text-primary">
          {article.title}
        </span>
      )}
      {article.summary ? (
        <p className="text-label text-text-secondary">{article.summary}</p>
      ) : null}
      {article.symbol ? (
        <Link
          href={`/stocks/${article.symbol}`}
          className="w-fit text-label text-text-secondary underline decoration-border underline-offset-4 hover:decoration-accent"
        >
          {article.symbol}
        </Link>
      ) : null}
    </li>
  );
}

export function NewsBriefing({
  market,
  company,
  stale,
  windowDays,
}: {
  market: BriefingArticle[];
  company: BriefingArticle[];
  stale: boolean;
  windowDays: number;
}) {
  if (market.length === 0 && company.length === 0) return null;

  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="news-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="news-heading" className="font-display text-section-heading text-text-primary">
          News
        </h2>
        {stale ? (
          <span className="text-label uppercase text-text-secondary">
            Nothing new in the last {windowDays} days — showing the most recent
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        {market.length > 0 ? (
          <div className="flex-1">
            <h3 className="pb-2 text-label uppercase text-text-secondary">Market-wide</h3>
            <ul>
              {market.map((a, i) => (
                <ArticleRow key={`${a.title}-${i}`} article={a} />
              ))}
            </ul>
          </div>
        ) : null}
        {company.length > 0 ? (
          <div className="flex-1">
            <h3 className="pb-2 text-label uppercase text-text-secondary">Company news</h3>
            <ul>
              {company.map((a, i) => (
                <ArticleRow key={`${a.symbol}-${i}`} article={a} />
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
