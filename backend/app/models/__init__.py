"""
Import every schema module here so Alembic's autogenerate (and
`Base.metadata` generally) can see every table. Nothing else should need
to import from here directly — import the specific module instead
(e.g. `from app.models.core import Company`).
"""

from app.models import (  # noqa: F401
    content,
    core,
    fundamentals,
    funds,
    market_data,
    market_pulse,
    ops,
    payments,
    portfolio,
    users,
)
