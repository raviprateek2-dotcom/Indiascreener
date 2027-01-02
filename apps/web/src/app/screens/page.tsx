import { api, defaultScreenSort } from "@/lib/api";
import { screenerSelection } from "@/lib/screenerHelpers";
import {
  trustedPreviewApiHeaders,
  trustedPreviewApiOrigin,
  usesTrustedPreviewApi,
} from "@/lib/trustedPreview.server";
import ScreensClient from "./ScreensClient";
import { StructuredData } from "@/components/StructuredData";

function firstValue(value?: string | string[]) {
  return (Array.isArray(value) ? value[0] : value) ?? null;
}

async function readInitialResults(formula: string) {
  const configured = process.env.INDISCREENER_API_ORIGIN;
  const preview = process.env.VERCEL_ENV === "preview";
  if (preview && !usesTrustedPreviewApi()) return;
  const origin =
    configured ?? (preview ? null : "https://indiscreener-api.vercel.app");
  if (!origin) return;
  const signal = AbortSignal.timeout(1500);
  try {
    const base = preview
      ? trustedPreviewApiOrigin(origin)
      : new URL(origin).origin;
    if (!base) return;
    const headers = preview ? await trustedPreviewApiHeaders() : undefined;
    const data = await api.runScreenQuery(formula, defaultScreenSort, {
      base,
      headers,
      signal,
    });
    return { formula, data, fetchedAt: Date.now() };
  } catch {
    // The browser runs the same query and can show its ordinary retry UI.
    return undefined;
  }
}

export default async function ScreensPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const selection = screenerSelection(
    firstValue(query.mode),
    firstValue(query.formula),
  );
  const initialResults = selection.hasSelection
    ? await readInitialResults(selection.formula)
    : undefined;
  return (
    <>
      <StructuredData
        path="/screens"
        name="Stock Screener"
        kind="CollectionPage"
      />
      <ScreensClient initialResults={initialResults} />
    </>
  );
}
