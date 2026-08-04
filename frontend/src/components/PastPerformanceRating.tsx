/**
 * The fund rating -- BUILD_PLAN.md Prompt 6.
 *
 * **This deliberately does not render stars.**
 *
 * BUILD_PLAN requires the rating be labelled everywhere as a
 * backward-looking performance classification, not a recommendation. A
 * caption alone can't carry that. Star glyphs are culturally loaded --
 * hotels, restaurants, product reviews -- and five gold stars *read* as
 * an endorsement no matter what text sits beneath them. The visual would
 * be making a claim the caption then has to retract, and people trust
 * the picture over the footnote.
 *
 * So it renders as a plain "4 of 5" with an explicit "past performance"
 * label, in neutral text rather than the accent colour. It looks like a
 * measurement because that is what it is. The full basis string from the
 * API is shown as real visible text, not tucked into a tooltip, on the
 * detail page where there's room; compact contexts still carry it as the
 * accessible name.
 *
 * `null` renders as "not rated" rather than as zero or an empty row -- a
 * 1-star fund is genuinely poorly classified, whereas an unrated fund is
 * simply unmeasured, and the two must not look alike.
 */

import type { StarRating } from "@/lib/types";

export function PastPerformanceRating({
  rating,
  showBasis = false,
}: {
  rating: StarRating | null;
  /** Detail pages show the basis in full; lists carry it accessibly. */
  showBasis?: boolean;
}) {
  if (rating === null) {
    return (
      <span className="text-table-cell text-text-secondary">
        Not rated
      </span>
    );
  }

  const label = `Past-performance rating ${rating.value} of ${rating.max}. ${rating.basis}`;

  return (
    <span className="flex flex-col gap-0.5">
      <span className="flex items-baseline gap-2" title={rating.basis} aria-label={label}>
        <span aria-hidden="true" className="text-label uppercase text-text-secondary">
          Past performance
        </span>
        <span aria-hidden="true" className="tabular-nums text-text-primary">
          {rating.value} of {rating.max}
        </span>
      </span>
      {showBasis ? (
        <span className="text-label text-text-secondary">{rating.basis}</span>
      ) : null}
    </span>
  );
}
