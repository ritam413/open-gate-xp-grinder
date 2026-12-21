"""Async REST client for `lfnovo/open-notebook` (:5055) via OpenRouter.

Purpose:
    Manage notebooks, upload lecture/PYQ sources, and run Open Notebook's
    two-step grounded chat flow (`/api/chat/context` then `/api/chat/execute`).
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import httpx


class OpenNotebookClient:
    """Async HTTP client wrapping Open Notebook's REST API."""

    def __init__(
        self, base_url: str = "http://127.0.0.1:5055", *, password: str = "",
        timeout_seconds: float = 180.0, http_client: httpx.AsyncClient | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        # OpenRouter synthesis over full lecture + PYQ context can take >60s, so allow 180s reads.
        self.timeout = httpx.Timeout(timeout_seconds, connect=10.0)
        self.headers = {"Authorization": f"Bearer {password}"} if password else {}
        self._injected_client = http_client

    @asynccontextmanager
    async def _session(self) -> AsyncIterator[httpx.AsyncClient]:
        if self._injected_client is not None:
            yield self._injected_client
            return
        async with httpx.AsyncClient(base_url=self.base_url, timeout=self.timeout, headers=self.headers) as client:
            yield client

    async def ensure_notebook(self, name: str, description: str = "") -> str:
        """Return an existing notebook ID by exact name, or create one if missing."""
        async with self._session() as client:
            resp = await client.get("/api/notebooks")
            resp.raise_for_status()
            items = resp.json()
            if isinstance(items, list):
                for item in items:
                    if item.get("name") == name and item.get("id"):
                        return str(item["id"])
            created = await client.post("/api/notebooks", json={"name": name, "description": description})
            created.raise_for_status()
            return str(created.json()["id"])

    async def upload_source(
        self, notebook_id: str, title: str, content: str | bytes, *,
        filename: str = "source.md", async_processing: bool = False,
    ) -> str:
        """Upload markdown or PDF bytes to a notebook and return the created source ID."""
        raw = content.encode("utf-8") if isinstance(content, str) else content
        mime = "application/pdf" if filename.lower().endswith(".pdf") else "text/markdown"
        data = {"notebook_id": notebook_id, "title": title, "async_processing": str(async_processing).lower()}
        async with self._session() as client:
            resp = await client.post("/api/sources", data=data, files={"file": (filename, raw, mime)})
            resp.raise_for_status()
            return str(resp.json()["id"])

    async def poll_source_ready(self, source_id: str, *, max_attempts: int = 30, interval_sec: float = 1.0) -> dict[str, Any]:
        """Poll `/api/sources/{id}/status` until indexing completes or raises."""
        async with self._session() as client:
            for _ in range(max_attempts):
                resp = await client.get(f"/api/sources/{source_id}/status")
                resp.raise_for_status()
                body: dict[str, Any] = resp.json()
                st = str(body.get("status", "")).lower()
                if st in ("completed", "ready", "done"):
                    return body
                if st == "failed":
                    raise RuntimeError(f"Open Notebook source {source_id} failed")
                await asyncio.sleep(interval_sec)
        raise TimeoutError(f"Timed out waiting for Open Notebook source {source_id}")

    async def build_chat_context(self, notebook_id: str, source_ids: list[str]) -> dict[str, Any]:
        """Step 1 of Open Notebook chat: build a full-content source context payload."""
        # Open Notebook requires full-content selection here before `/api/chat/execute` runs.
        payload = {"notebook_id": notebook_id, "context_config": {"sources": {sid: "full content" for sid in source_ids}, "notes": {}}}
        async with self._session() as client:
            resp = await client.post("/api/chat/context", json=payload)
            resp.raise_for_status()
            body: dict[str, Any] = resp.json()
            return body.get("context", body)

    async def execute_chat(
        self, notebook_id: str, context: dict[str, Any], message: str, *, model_override: str | None = None
    ) -> str:
        """Step 2 of Open Notebook chat: run grounded generation against `context`."""
        payload: dict[str, Any] = {"notebook_id": notebook_id, "context": context, "message": message}
        if model_override:
            payload["model_override"] = model_override
        async with self._session() as client:
            resp = await client.post("/api/chat/execute", json=payload)
            resp.raise_for_status()
            return _extract_reply_text(resp.json())


def _extract_reply_text(body: Any) -> str:
    """Normalize Open Notebook `/api/chat/execute` response variants to plain text."""
    if isinstance(body, dict):
        messages = body.get("messages")
        if isinstance(messages, list) and messages and isinstance(messages[-1], dict) and "content" in messages[-1]:
            return str(messages[-1]["content"])
        for key in ("response", "message", "content", "output"):
            if body.get(key):
                return str(body[key])
    return str(body)
