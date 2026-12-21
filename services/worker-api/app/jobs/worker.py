"""Standalone DB-polling worker process (`python -m app.jobs.worker`)."""

from __future__ import annotations

import asyncio

from app.config import get_settings
from app.jobs.runner import JobRunner
from app.jobs.store import require_job_store
from app.logging_setup import configure_logging


async def _main() -> None:
    settings = get_settings()
    configure_logging(settings.log_level)
    store = require_job_store(settings)
    runner = JobRunner(settings, store)
    await runner.run_forever()


if __name__ == "__main__":
    asyncio.run(_main())
