"""Unit tests for Stage 4 Open Notebook REST client and GATE PYQ subject seeder.

Purpose:
    Verify `OpenNotebookClient` enforces the 180s read timeout, optional Bearer
    auth, notebook lookup/creation, and 2-step `/api/chat/context` -> `/api/chat/execute`
    contract, and verify `pyq_seeder` enforces `ALLOWED_PYQ_DIRS` and routes
    extracted PYQ segments into per-subject notebooks.

Boundaries:
    Mocks `httpx.AsyncClient` and PDF text extraction so tests stay deterministic.
"""

from __future__ import annotations

from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest

from app.pipeline.open_notebook import OpenNotebookClient
from app.pipeline.pyq_seeder import classify_gate_subject, seed_pyq_directory


def _mock_response(status_code: int, payload: object) -> MagicMock:
    """Build a lightweight mock `httpx.Response`."""
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = payload
    resp.raise_for_status = MagicMock()
    if status_code >= 400:
        resp.raise_for_status.side_effect = httpx.HTTPStatusError(
            "HTTP error", request=MagicMock(), response=resp
        )
    return resp


@pytest.mark.asyncio
async def test_open_notebook_client_uses_180s_timeout_and_two_step_chat() -> None:
    """Client configures 180s read timeout, Bearer auth, and 2-step chat context."""
    mock_http = AsyncMock(spec=httpx.AsyncClient)
    mock_http.get.return_value = _mock_response(200, [{"id": "nb_os", "name": "GATE PYQ - Operating Systems"}])
    mock_http.post.side_effect = [
        _mock_response(200, {"id": "src_1"}),
        _mock_response(200, {"context": {"sources": ["src_1"]}}),
        _mock_response(200, {"messages": [{"role": "assistant", "content": "[{\"question_type\":\"nat\"}]"}]}),
    ]

    client = OpenNotebookClient(
        base_url="http://127.0.0.1:5055/",
        password="nb-secret",
        http_client=mock_http,
    )
    assert client.timeout.read == 180.0
    assert client.headers["Authorization"] == "Bearer nb-secret"

    nb_id = await client.ensure_notebook("GATE PYQ - Operating Systems")
    assert nb_id == "nb_os"

    src_id = await client.upload_source(nb_id, "OS Lecture", "Paging notes", filename="lecture.md")
    assert src_id == "src_1"

    ctx = await client.build_chat_context(nb_id, [src_id])
    reply = await client.execute_chat(nb_id, ctx, "Generate 5 GATE problems")
    assert "question_type" in reply
    assert mock_http.post.call_args_list[1].args[0] == "/api/chat/context"
    assert mock_http.post.call_args_list[2].args[0] == "/api/chat/execute"


@pytest.mark.asyncio
async def test_pyq_seeder_rejects_unlisted_dir_and_seeds_subject_notebooks(tmp_path: Path) -> None:
    """PYQ seeder blocks paths outside `allowed_pyq_dirs` and uploads subject digests."""
    with pytest.raises(ValueError, match="allowed"):
        await seed_pyq_directory(
            tmp_path / ".." / "outside",
            allowed_pyq_dirs=[tmp_path],
            client=MagicMock(spec=OpenNotebookClient),
        )

    pdf_file = tmp_path / "GATE_2022_CS.pdf"
    pdf_file.write_bytes(b"%PDF-1.4 mock")

    fake_client = AsyncMock(spec=OpenNotebookClient)
    fake_client.ensure_notebook.side_effect = lambda name, **_kw: f"nb::{name}"
    fake_client.upload_source.return_value = "src_pyq_1"

    sample_text = (
        "Q.1 Consider a 4-way set associative cache with TLB page fault handling.\n\n"
        "Q.2 Let L be a regular language accepted by a minimal DFA with 5 states."
    )
    with patch("app.pipeline.pyq_seeder.extract_pdf_text", return_value=sample_text):
        summary = await seed_pyq_directory(
            tmp_path,
            allowed_pyq_dirs=[tmp_path],
            client=fake_client,
        )

    assert summary.files_scanned == 1
    assert summary.sources_uploaded >= 2
    assert classify_gate_subject("Minimal DFA and pumping lemma") == "Theory of Computation"
    assert classify_gate_subject("Page fault and TLB hit ratio") == "Operating Systems"
