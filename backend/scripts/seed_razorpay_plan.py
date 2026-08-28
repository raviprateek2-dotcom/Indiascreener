"""
Create the Razorpay subscription Plan(s) the app bills against, and print the
plan_id to put in RAZORPAY_PLAN_ID. This is the one script standing between a
configured Razorpay account and the first real checkout (flagged in
PROJECT_STATUS as "needed before first real checkout").

Only the MONTHLY plan is required today: app/services/razorpay.py
`create_subscription` uses the single `settings.razorpay_plan_id`, and the
/subscription/checkout route creates a monthly recurring subscription. The
semi-annual and annual plans are created too (idempotently) so the ids are
ready when multi-cycle billing gets wired to the backend; the ₹6,999 Lifetime
tier is a one-time Order, not a Plan, so it is intentionally not seeded here.

Idempotent: Razorpay plans cannot be deleted and `plan.create` always makes a
new one, so this first lists existing plans and REUSES any whose item name
matches — safe to re-run without spawning duplicates.

Reads RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET from settings. Point them at your
TEST keys first to dry-run, then LIVE keys for the real plan.

Usage (inside the backend container, with Razorpay keys set):
  python scripts/seed_razorpay_plan.py            # create/reuse + print ids
  python scripts/seed_razorpay_plan.py --list     # just list existing plans
"""

from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings  # noqa: E402

# name -> plan definition. `amount` is in paise. `env_primary` marks the one
# that goes in RAZORPAY_PLAN_ID (what the backend bills against today).
PLANS: dict[str, dict] = {
    "TheScreener Pro — Monthly": {
        "period": "monthly",
        "interval": 1,
        "amount": 29900,  # ₹299
        "description": "Pro access, billed monthly. Cancel anytime.",
        "env_primary": True,
    },
    "TheScreener Pro — 6 Months": {
        "period": "monthly",
        "interval": 6,
        "amount": 149900,  # ₹1,499
        "description": "Pro access, billed every 6 months.",
        "env_primary": False,
    },
    "TheScreener Pro — Annual": {
        "period": "yearly",
        "interval": 1,
        "amount": 249900,  # ₹2,499
        "description": "Pro access, billed yearly (2 months free).",
        "env_primary": False,
    },
}


def _client():
    if not settings.razorpay_key_id or not settings.razorpay_key_secret:
        sys.exit(
            "RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set. Set them (test "
            "keys first) in the environment and re-run."
        )
    import razorpay  # imported here so --help works without the SDK/keys

    return razorpay.Client(auth=(settings.razorpay_key_id, settings.razorpay_key_secret))


def _existing_by_name(client) -> dict[str, str]:
    """{item_name: plan_id} for plans already on the account."""
    out: dict[str, str] = {}
    resp = client.plan.all({"count": 100})
    for p in resp.get("items", []):
        name = (p.get("item") or {}).get("name")
        if name:
            out.setdefault(name, p["id"])
    return out


def main() -> None:
    mode_list = "--list" in sys.argv[1:]
    client = _client()
    live = bool(settings.razorpay_key_id and settings.razorpay_key_id.startswith("rzp_live_"))
    existing = _existing_by_name(client)

    if mode_list:
        if not existing:
            print("No plans on this Razorpay account yet.")
        for name, pid in existing.items():
            print(f"  {pid}  {name}")
        return

    print(f"Razorpay mode: {'LIVE' if live else 'TEST'}\n")
    primary_id: str | None = None
    for name, spec in PLANS.items():
        if name in existing:
            pid = existing[name]
            action = "reused"
        else:
            created = client.plan.create(
                {
                    "period": spec["period"],
                    "interval": spec["interval"],
                    "item": {
                        "name": name,
                        "amount": spec["amount"],
                        "currency": "INR",
                        "description": spec["description"],
                    },
                    "notes": {"app": "thescreener", "tier": "pro"},
                }
            )
            pid = created["id"]
            action = "created"
        rupees = spec["amount"] // 100
        star = " *" if spec["env_primary"] else "  "
        print(f"{star}{action:8} {pid}  ₹{rupees:>5}  {name}")
        if spec["env_primary"]:
            primary_id = pid

    if primary_id:
        print("\n* = the plan the backend bills against today. Set this in your env:")
        print(f"\n    RAZORPAY_PLAN_ID={primary_id}\n")
        if not live:
            print("This is a TEST plan id. Re-run with LIVE keys before going live.")


if __name__ == "__main__":
    main()
