"""
Community-screen public handle -- the missing piece migration
346dc8d5bda7 (Prompt 17 Slice C) added `Account.handle` for: "Setting a
real handle needs its own account-settings UI, which is out of this
slice's scope -- this migration only adds the column so the feature
has somewhere real to read from once that UI exists." This is that UI's
backend half. The read side (app/services/screener/community.py's
`_creator_handle`, falling back to "Anonymous") is unchanged.

Same shape as app/services/key_metrics.py: pure validation functions,
domain exceptions the router translates to HTTP status, checked
server-side regardless of what the picker UI allows.
"""

from __future__ import annotations

import re

from sqlalchemy.orm import Session

from app.models.users import Account

HANDLE_PATTERN = re.compile(r"^[a-zA-Z0-9_]{3,30}$")


class InvalidHandleError(Exception):
    """Bad format -- surfaced as a 400 by the router."""


class HandleTakenError(Exception):
    """A different account already has this handle -- surfaced as a
    409 by the router, same status auth.py's signup uses for a
    duplicate email."""


def set_handle(db: Session, user: Account, raw_handle: str | None) -> str | None:
    """Validates and persists a new handle for `user`. None or an
    empty/whitespace-only string clears it back to unset (the account
    reads as "Anonymous" on public screens again) -- not an error.

    Checked with a direct pre-check query rather than relying on the
    column's raw IntegrityError, so a collision returns a clear
    HandleTakenError instead of a generic 500 -- same reasoning as
    auth.py's signup pre-checking email. `Account.id != user.id` is
    excluded from the collision check so re-submitting your own
    current handle unchanged never self-conflicts.
    """
    if raw_handle is None or raw_handle.strip() == "":
        user.handle = None
        return None

    handle = raw_handle.strip()
    if not HANDLE_PATTERN.match(handle):
        raise InvalidHandleError(
            "Handle must be 3-30 characters: letters, numbers, or underscores only."
        )

    existing = db.query(Account).filter(Account.handle == handle, Account.id != user.id).first()
    if existing is not None:
        raise HandleTakenError(f"{handle!r} is already taken.")

    user.handle = handle
    return handle
