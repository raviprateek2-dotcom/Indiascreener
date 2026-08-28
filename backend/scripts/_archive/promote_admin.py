"""
Flip an existing account's is_admin flag to true -- nothing seeds an
admin account by default (seed_companies.py/seed_presets.py seed data,
not people), so this is how you get your own dev account into the admin
dashboard the first time.

Idempotent: re-running on an already-admin account is a no-op, not an
error.

Run: docker compose exec backend python scripts/promote_admin.py you@example.com
"""

from __future__ import annotations

import sys

from app.db.session import SessionLocal
from app.models.users import Account

if len(sys.argv) != 2:
    print("Usage: python scripts/promote_admin.py <email>", file=sys.stderr)
    sys.exit(1)

email = sys.argv[1]

db = SessionLocal()
account = db.query(Account).filter(Account.email == email).one_or_none()
if account is None:
    print(f"No account found with email {email!r}", file=sys.stderr)
    sys.exit(1)

if account.is_admin:
    print(f"{email} is already an admin -- nothing to do.")
else:
    account.is_admin = True
    db.commit()
    print(f"{email} is now an admin.")

db.close()
