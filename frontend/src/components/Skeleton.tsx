/**
 * BUILD_PLAN Prompt 8 motion rule: "skeleton loaders instead of
 * spinners". Uses Tailwind's built-in `animate-pulse` (respects
 * prefers-reduced-motion globally via globals.css, not per-component).
 */
type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className = "h-4 w-full" }: SkeletonProps) {
  return (
    <span
      role="presentation"
      aria-hidden="true"
      className={`block animate-pulse rounded-md bg-surface-muted/60 ${className}`}
    />
  );
}

/** Convenience wrapper for a block of N skeleton lines (e.g. a loading table row). */
export function SkeletonLines({ count = 3, className = "h-4 w-full" }: { count?: number; className?: string }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={className} />
      ))}
    </div>
  );
}
