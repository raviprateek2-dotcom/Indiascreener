import type { Metadata } from "next";
import { ExcelAddinGenerator } from "@/components/tools/ExcelAddinGenerator";
import { Disclaimer } from "@/components/Disclaimer";

export const metadata: Metadata = {
  title: "Excel & Google Sheets Live Add-In · TheScreener",
  description:
    "Stream live Indian market fundamentals, 10-year financial metrics, and forensic health scores directly into Excel and Google Sheets models.",
};

export default function SheetsAddonPage() {
  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex flex-col gap-8">
      <ExcelAddinGenerator />
      <Disclaimer />
    </main>
  );
}
