import { Disclaimer } from "@/components/Disclaimer";

export default function Home() {
  return (
    <main className="min-h-screen p-8">
      <h1 className="text-2xl font-semibold">IndiScreener (hot reload test)</h1>
      <p className="mt-2 text-gray-400">
        Foundation scaffold — Prompt 1. Screening, company pages, and
        everything else land in later prompts per docs/BUILD_PLAN.md.
      </p>
      <Disclaimer />
    </main>
  );
}
