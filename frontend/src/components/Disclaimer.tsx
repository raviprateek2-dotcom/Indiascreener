/**
 * Required on every page that shows screening results, a technical
 * signal, or any preset screener output — see CLAUDE.md's non-negotiable
 * rules. Established here in the foundation scaffold specifically so it
 * is trivial to include from the first page onward, rather than an
 * afterthought that gets missed on some pages (as it did once before in
 * this project's history).
 */
export function Disclaimer() {
  return (
    <p role="note" className="text-sm text-gray-500 border-t border-gray-800 pt-3 mt-6">
      For informational and educational purposes only. Not investment
      advice. Data may be delayed or incomplete. Consult a
      SEBI-registered investment adviser before making investment
      decisions.
    </p>
  );
}
