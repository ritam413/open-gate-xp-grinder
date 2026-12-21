"""25-min transcript chunking, LaTeX JSON repair, and solve-required GATE question gate.

Purpose:
    Chunk timestamped segments into 25-minute windows, query Open Notebook
    grounded in subject PYQs, repair LLM LaTeX escapes, and enforce
    pen-and-paper Pydantic (typed schema validator) contracts.
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Literal
from pydantic import BaseModel, Field, model_validator
from app.pipeline.open_notebook import OpenNotebookClient

# Escape single-backslash LaTeX (`\frac`, `\times`, `\neq`) so JSON doesn't turn `\f`/`\t`/`\n` into control chars.
_LATEX_ESCAPE_RE = re.compile(
    r'(\\\\)|(\\(?:f(?=rac)|t(?=imes|heta|ext)|b(?=eta|inom)|n(?=eq|abla|ot)|r(?=ightarrow|ho)|[^"\\/bfnrtu]))'
)


@dataclass(frozen=True, slots=True)
class ChunkWindow:
    """One 25-minute transcript window preserving lecture timestamps."""
    index: int
    start_sec: int
    end_sec: int
    text: str


class GeneratedQuestion(BaseModel):
    """Validated GATE CSE pen-and-paper question matching `questions` schema."""
    question_type: Literal["nat", "mcq", "derivation", "proof"]
    prompt_md: str = Field(min_length=1)
    options_json: list[str] | None = None
    diagram_mermaid: str | None = None
    solution_md: str = Field(min_length=1)
    expected_answer: str | None = None
    tolerance: float = Field(default=0.01, ge=0.0)
    source_timestamp_sec: int = Field(ge=0)
    difficulty: Literal["gate_easy", "gate_medium", "gate_hard"] = "gate_medium"

    @model_validator(mode="after")
    def _enforce_solve_contract(self) -> GeneratedQuestion:
        # Mirror Postgres `001_initial_schema.sql` CHECK constraints before DB insert.
        if self.question_type == "mcq":
            opts = [o.strip() for o in (self.options_json or []) if isinstance(o, str) and o.strip()]
            if len(opts) < 2:
                raise ValueError("Solve-required MCQ requires >= 2 options in options_json")
            self.options_json = opts
            if not (self.expected_answer and self.expected_answer.strip()):
                raise ValueError("MCQ requires expected_answer")
        elif self.options_json is not None:
            raise ValueError("options_json is only valid when question_type is 'mcq'")
        elif self.question_type == "nat" and not (self.expected_answer and self.expected_answer.strip()):
            raise ValueError("NAT requires numeric expected_answer")
        return self


def chunk_transcript_segments(segments: Sequence[dict[str, Any]], *, window_seconds: int = 1500) -> list[ChunkWindow]:
    """Group Whisper segments into fixed-duration windows (default 1500s / 25 min)."""
    buckets: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for seg in segments:
        if text := str(seg.get("text", "")).strip():
            start = max(0, int(float(seg.get("start", 0))))
            buckets[start // max(1, window_seconds)].append({**seg, "start": start, "text": text})
    windows: list[ChunkWindow] = []
    for idx in sorted(buckets):
        items = buckets[idx]
        lines = [f"[{int(s['start']) // 60:02d}:{int(s['start']) % 60:02d}] {s['text']}" for s in items]
        windows.append(ChunkWindow(idx, int(items[0]["start"]), int(float(items[-1].get("end", items[-1]["start"]))), "\n".join(lines)))
    return windows


def repair_latex_json(raw_text: str) -> str:
    """Strip markdown fences and escape unescaped LaTeX backslashes inside JSON."""
    cleaned = raw_text.strip()
    if "```" in cleaned:
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.IGNORECASE | re.MULTILINE).strip()
    # Slice the outer `[...]` array in case the LLM added intro/outro prose around the JSON.
    start, end = cleaned.find("["), cleaned.rfind("]")
    if start != -1 and end > start:
        cleaned = cleaned[start : end + 1]
    return _LATEX_ESCAPE_RE.sub(lambda m: m.group(1) if m.group(1) else "\\" + m.group(2), cleaned)


def parse_and_validate_gate_problems(raw_text: str) -> list[GeneratedQuestion]:
    """Parse repaired JSON output and enforce pen-and-paper Pydantic constraints."""
    payload = json.loads(repair_latex_json(raw_text))
    if not isinstance(payload, list) or not payload:
        raise ValueError("Expected non-empty JSON array of GATE problems")
    return [GeneratedQuestion.model_validate(item) for item in payload]


def _collect_prompt(subject: str, start_sec: int) -> str:
    return (
        f"Using {subject} GATE CSE PYQs in this notebook and this lecture window (starting {start_sec}s), "
        "output ONLY a JSON array of 2-3 pen-and-paper GATE problems (`nat`, solve-required `mcq` with "
        "`options_json`, `derivation`, or `proof`; optional `diagram_mermaid`) with `prompt_md`, "
        "`solution_md`, `expected_answer`, `tolerance`, `source_timestamp_sec`, and `difficulty`."
    )

async def generate_questions_for_transcript(
    client: OpenNotebookClient, *, subject: str, title: str, segments: Sequence[dict[str, Any]], max_questions: int = 5
) -> tuple[str, list[GeneratedQuestion]]:
    """Generate PYQ-grounded pen-and-paper problems across 25-min transcript chunks."""
    notebook_id = await client.ensure_notebook(f"GATE PYQ - {subject}")
    windows = chunk_transcript_segments(segments) or [ChunkWindow(0, 0, 0, title)]
    collected: list[GeneratedQuestion] = []
    for win in windows:
        src_id = await client.upload_source(notebook_id, f"{title} (Part {win.index + 1})", win.text)
        ctx = await client.build_chat_context(notebook_id, [src_id])
        collected.extend(parse_and_validate_gate_problems(await client.execute_chat(notebook_id, ctx, _collect_prompt(subject, win.start_sec))))
        if len(collected) >= max_questions:
            break
    return notebook_id, collected[:max_questions]
