export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-10 lg:px-8 animate-pulse">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between mb-8">
        <div className="h-10 w-48 rounded bg-surface/50"></div>
        <div className="h-10 w-32 rounded bg-surface/50"></div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        <div className="w-full lg:w-1/4">
          <div className="h-[600px] w-full rounded-lg bg-surface/30"></div>
        </div>
        <div className="w-full lg:w-3/4">
          <div className="h-[600px] w-full rounded-lg bg-surface/30"></div>
        </div>
      </div>
    </main>
  );
}
