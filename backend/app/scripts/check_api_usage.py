from __future__ import annotations

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.ops import ApiUsageLog
from app.services.indianapi import budget


def main():
    db = SessionLocal()
    total_used = budget.current_usage(db)
    by_endpoint = budget.usage_by_endpoint(db)
    all_logs = (
        db.query(ApiUsageLog)
        .order_by(ApiUsageLog.month.desc(), ApiUsageLog.request_count.desc())
        .all()
    )

    print("=" * 60)
    print("           INDIANAPI MONTHLY BUDGET & USAGE REPORT           ")
    print("=" * 60)
    print(f"Provider:              {budget.PROVIDER}")
    print(f"Current Month:         {budget._current_month()}")
    print(f"Monthly Budget:        {settings.indianapi_monthly_budget:,} calls")
    soft_limit = int(settings.indianapi_monthly_budget * settings.indianapi_budget_soft_limit_pct)
    print(
        f"Soft Limit Threshold:  {soft_limit:,} calls ({int(settings.indianapi_budget_soft_limit_pct * 100)}%)"
    )
    print(f"Current Month Usage:   {total_used:,} calls")
    print(
        f"Remaining Budget:      {max(0, settings.indianapi_monthly_budget - total_used):,} calls"
    )
    pct_used = (
        (total_used / settings.indianapi_monthly_budget) * 100
        if settings.indianapi_monthly_budget
        else 0
    )
    print(f"Budget Consumed:       {pct_used:.2f}%")

    is_ok = budget.should_allow(db, budget.Priority.LOW)
    gov_status = "HEALTHY (Allow All Priorities)" if is_ok else "DEGRADED (Cuts Low Priority)"
    print(f"Governor Status:       {gov_status}")

    print("\n--- Breakdown by Endpoint (Current Month) ---")
    if by_endpoint:
        for ep, count in sorted(by_endpoint.items(), key=lambda x: x[1], reverse=True):
            print(f"  - {ep:32}: {count:6,} calls")
    else:
        print("  - No external calls recorded for current month.")

    print("\n--- All Recorded Usage Logs in ops.api_usage_log ---")
    if all_logs:
        for log in all_logs:
            print(f"  - Month {log.month} | {log.endpoint:32}: {log.request_count:6,} calls")
    else:
        print("  - Log table is empty.")

    db.close()


if __name__ == "__main__":
    main()
