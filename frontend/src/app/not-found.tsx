import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The page you are looking for could not be found.",
};

export default function NotFound() {
  return (
    <main id="main-content" className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex flex-col items-center gap-4">
        <span className="rounded-full bg-accent/10 px-3.5 py-1 text-label font-medium text-accent">
          404 Error
        </span>
        <h1 className="font-display text-hero text-text-primary">
          Page Not Found
        </h1>
        <p className="text-body text-text-secondary leading-relaxed">
          The page or company you are looking for doesn&apos;t exist or may have been moved.
          Use the quick links below or press <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 text-label text-text-primary font-mono">⌘K</kbd> to search.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 press-scale"
          >
            Explore Markets
          </Link>
          <Link
            href="/screener"
            className="rounded-md border border-border bg-surface px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated press-scale"
          >
            Stock Screener
          </Link>
          <Link
            href="/learn"
            className="rounded-md border border-border bg-surface px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated press-scale"
          >
            Learning Hub
          </Link>
        </div>
      </div>
    </main>
  );
}
