export default function Loading() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10 lg:px-8 lg:py-14 animate-pulse">
      {/* Snapshot Header Skeleton */}
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-2">
          <div className="h-10 w-48 rounded bg-surface/50"></div>
          <div className="h-6 w-32 rounded bg-surface/50"></div>
        </div>
        <div className="flex flex-col gap-2 md:items-end">
          <div className="h-12 w-32 rounded bg-surface/50"></div>
          <div className="h-6 w-24 rounded bg-surface/50"></div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-1">
            <div className="h-4 w-16 rounded bg-surface/50"></div>
            <div className="h-6 w-20 rounded bg-surface/50"></div>
          </div>
        ))}
      </div>

      {/* Main Content Skeleton */}
      <div className="mt-12 space-y-12">
        <div className="h-96 w-full rounded-lg bg-surface/30"></div>
        <div className="h-64 w-full rounded-lg bg-surface/30"></div>
        <div className="h-64 w-full rounded-lg bg-surface/30"></div>
      </div>
    </main>
  );
}
