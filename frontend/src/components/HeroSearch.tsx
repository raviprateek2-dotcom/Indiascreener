"use client";

export function HeroSearch() {
  return (
    <button
      type="button"
      onClick={() =>
        document.dispatchEvent(new CustomEvent("open-command-palette"))
      }
      className="flex w-full items-center gap-3 rounded-lg border border-border bg-base/50 px-4 py-3 text-body text-text-secondary transition-colors hover:border-text-secondary hover:text-text-primary"
      aria-label="Search stocks, screens, and pages"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 20 20"
        fill="currentColor"
        className="size-5 shrink-0"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
          clipRule="evenodd"
        />
      </svg>
      <span>Search stocks, screens, pages…</span>
      <kbd className="ml-auto hidden rounded border border-border bg-elevated px-2 py-0.5 text-label text-text-secondary sm:inline-block">
        ⌘K
      </kbd>
    </button>
  );
}
