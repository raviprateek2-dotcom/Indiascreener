/**
 * Required on every page that shows screening results, a technical
 * signal, or any preset screener output — see CLAUDE.md's non-negotiable
 * rules. Established here in the foundation scaffold specifically so it
 * is trivial to include from the first page onward, rather than an
 * afterthought that gets missed on some pages (as it did once before in
 * this project's history).
 *
 * Deliberately NOT tiny gray footer text: a compliance-required notice
 * that's easy to miss defeats its own purpose. Styled as a legible,
 * bordered band using the `info` token (not `warning`/gain/loss, which
 * are reserved for market-data meaning) so it reads as informational
 * rather than alarming, but is never mistaken for decorative fine print.
 */
export function Disclaimer() {
  return (
    <div
      role="note"
      className="flex gap-3 rounded-md border-l-4 border-info bg-surface px-4 py-3 mt-6 text-body"
    >
      <span aria-hidden="true" className="text-info">
        ⓘ
      </span>
      <p className="text-text-secondary">
        For informational and educational purposes only. Not investment
        advice. Data may be delayed or incomplete. Consult a
        SEBI-registered investment adviser before making investment
        decisions.
      </p>
    </div>
  );
}
