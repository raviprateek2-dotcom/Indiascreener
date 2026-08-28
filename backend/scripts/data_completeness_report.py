"""
Per-company data completeness + integrity report (ultra-stability Step 4).

Runs the completeness matrix over all 998 companies, prints the per-vertical
tally and any integrity-invariant violations, persists the gaps durably to
ops.data_quality_flags (coverage_gap / staleness), and writes a per-company
CSV so the whole universe can be audited in one pass.

Usage (inside the backend container):
  python scripts/data_completeness_report.py            # report + write flags
  python scripts/data_completeness_report.py --no-write  # report only
  python scripts/data_completeness_report.py --csv /app/completeness.csv
"""

from __future__ import annotations

import csv
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db.session import SessionLocal  # noqa: E402
from app.services.data_completeness import (  # noqa: E402
    DAILY_VERTICALS,
    PERIODIC_VERTICALS,
    check_integrity_invariants,
    compute_completeness_matrix,
    persist_gap_flags,
)

VERTICALS = (*DAILY_VERTICALS, *PERIODIC_VERTICALS)


def main() -> None:
    args = sys.argv[1:]
    write_flags = "--no-write" not in args
    csv_path = "/app/data_completeness.csv"
    if "--csv" in args:
        csv_path = args[args.index("--csv") + 1]

    db = SessionLocal()
    try:
        matrix = compute_completeness_matrix(db)
        print(
            f"Completeness as of {matrix['generated_at']} "
            f"(expected trading day {matrix['expected_trading_day']})"
        )
        print(f"  {matrix['fully_ok']}/{matrix['total_companies']} companies fully OK\n")
        print(f"  {'vertical':14} {'ok':>5} {'stale':>6} {'missing':>8} {'src_unavail':>12}")
        for v in VERTICALS:
            t = matrix["tally"][v]
            print(
                f"  {v:14} {t['ok']:>5} {t['stale']:>6} {t['missing']:>8} "
                f"{t['source_unavailable']:>12}"
            )

        print("\n  Integrity invariants:")
        violations = check_integrity_invariants(db)
        if not violations:
            print("    ALL CLEAN")
        for v in violations:
            print(f"    [{v['invariant']}] {v['count']}: {v['symbols'][:10]}")

        # per-company CSV
        with open(csv_path, "w", newline="") as fh:
            w = csv.writer(fh)
            w.writerow(["symbol", "name", "sector", *VERTICALS, "corporate_actions", "fully_ok"])
            for m in matrix["companies"]:
                w.writerow(
                    [
                        m["symbol"],
                        m["name"],
                        m["sector"],
                        *[m["states"][v] for v in VERTICALS],
                        m["corporate_actions"],
                        m["fully_ok"],
                    ]
                )
        print(f"\n  Wrote per-company CSV -> {csv_path}")

        if write_flags:
            n = persist_gap_flags(db, matrix)
            print(f"  Persisted {n} coverage/staleness flags to ops.data_quality_flags")
        else:
            print("  (--no-write: flags not persisted)")
    finally:
        db.close()


if __name__ == "__main__":
    main()
