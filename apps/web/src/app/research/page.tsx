import type { Metadata } from "next";
import { ResearchWorkspace } from "@/components/ResearchWorkspace";

export const metadata: Metadata = {
  title: "Stock Research",
  description:
    "Ask about NSE and BSE equities, compare companies, and inspect the sources behind your answers.",
};

export default async function ResearchPage({
  searchParams,
}: {
  searchParams: Promise<{
    symbol?: string | string[];
    basis?: string | string[];
    filingId?: string | string[];
    filingTitle?: string | string[];
    filingDate?: string | string[];
    filingCategory?: string | string[];
    titleOnly?: string | string[];
    optionIndex?: string | string[];
    optionExpiry?: string | string[];
    optionSnap?: string | string[];
    optionSource?: string | string[];
    mfCodes?: string | string[];
  }>;
}) {
  const {
    symbol,
    basis,
    filingId,
    filingTitle,
    filingDate,
    filingCategory,
    titleOnly,
    optionIndex,
    optionExpiry,
    optionSnap,
    optionSource,
    mfCodes,
  } = await searchParams;
  const company =
    typeof symbol === "string" && /^[A-Z\d&.-]{1,32}$/i.test(symbol)
      ? symbol.toUpperCase()
      : undefined;
  const parsedFilingId =
    typeof filingId === "string" && /^\d+$/.test(filingId)
      ? Number(filingId)
      : undefined;
  const filing = parsedFilingId
    ? {
        id: parsedFilingId,
        title:
          typeof filingTitle === "string"
            ? filingTitle
            : `Filing #${parsedFilingId}`,
        date: typeof filingDate === "string" ? filingDate : undefined,
        category:
          typeof filingCategory === "string" ? filingCategory : undefined,
        isTitleOnly: titleOnly === "1",
      }
    : undefined;
  const optionContext =
    typeof optionIndex === "string" && optionIndex.trim()
      ? {
          indexSymbol: optionIndex.trim().toUpperCase(),
          expiryDate:
            typeof optionExpiry === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(optionExpiry)
              ? optionExpiry
              : undefined,
          snapshotTime: typeof optionSnap === "string" ? optionSnap : undefined,
          source: typeof optionSource === "string" ? optionSource : undefined,
        }
      : undefined;
  const parsedMfCodes =
    typeof mfCodes === "string"
      ? mfCodes
          .split(",")
          .map((s) => s.trim())
          .filter((s) => /^\d{3,12}$/.test(s))
          .slice(0, 2)
      : undefined;
  return (
    <ResearchWorkspace
      company={company}
      basis={basis === "standalone" ? "standalone" : "consolidated"}
      filing={filing}
      optionContext={optionContext}
      mfCodes={
        parsedMfCodes && parsedMfCodes.length > 0 ? parsedMfCodes : undefined
      }
    />
  );
}
