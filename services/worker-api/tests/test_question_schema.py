"""Unit tests for Stage 4 question generation schema, LaTeX JSON repair, and 25-min chunking.

Purpose:
    Verify `parse_and_validate_gate_problems` enforces solve-required GATE CSE
    question contracts (`nat`, solve-required `mcq` with `options_json`,
    `derivation`, `proof`, `diagram_mermaid`), rejects trivia MCQs, preserves
    `source_timestamp_sec`, recovers single-backslash LaTeX escapes, and chunks
    transcripts into 25-minute windows.
"""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.pipeline.question_gen import (
    chunk_transcript_segments,
    parse_and_validate_gate_problems,
)


def test_rejects_trivia_mcq_preserves_timestamp_and_recovers_latex_escapes() -> None:
    """Valid NAT with LaTeX parses cleanly while trivia MCQ without options/solution fails."""
    raw = (
        r'[{"question_type":"nat","prompt_md":"Find $\\frac{1}{2}$ + $\alpha$",'
        r'"solution_md":"Compute $\frac{1}{2}$ = $0.5$","expected_answer":"0.5",'
        r'"tolerance":0.01,"source_timestamp_sec":842,"difficulty":"gate_hard"}]'
    )
    problems = parse_and_validate_gate_problems(raw)
    assert len(problems) == 1
    assert problems[0].source_timestamp_sec == 842
    assert r"\frac{1}{2}" in problems[0].prompt_md
    assert r"\frac{1}{2}" in problems[0].solution_md
    assert r"\alpha" in problems[0].prompt_md

    with pytest.raises(ValidationError):
        parse_and_validate_gate_problems('[{"question_type":"mcq","prompt_md":"Pick A"}]')


def test_accepts_solve_required_mcq_with_options_and_mermaid_diagram() -> None:
    """Solve-required MCQ with >=2 options, solution, answer, and Mermaid diagram is valid."""
    raw = """```json
    [
      {
        "question_type": "mcq",
        "prompt_md": "Trace how many strings of length 3 reach accepting state q2.",
        "options_json": ["1", "2", "3", "4"],
        "diagram_mermaid": "stateDiagram-v2\\n [*] --> q0\\n q0 --> q1: a\\n q1 --> q2: b",
        "solution_md": "Enumerate length-3 walks from q0 to q2.",
        "expected_answer": "2",
        "source_timestamp_sec": 410,
        "difficulty": "gate_medium"
      }
    ]
    ```"""
    problems = parse_and_validate_gate_problems(raw)
    assert len(problems) == 1
    assert problems[0].question_type == "mcq"
    assert problems[0].options_json == ["1", "2", "3", "4"]
    assert problems[0].diagram_mermaid is not None


def test_rejects_nat_missing_expected_answer_and_mcq_with_single_option() -> None:
    """NAT without `expected_answer` and MCQ with <2 options both raise ValidationError."""
    with pytest.raises(ValidationError):
        parse_and_validate_gate_problems(
            '[{"question_type":"nat","prompt_md":"Find X","solution_md":"X=1","source_timestamp_sec":10}]'
        )
    with pytest.raises(ValidationError):
        parse_and_validate_gate_problems(
            '[{"question_type":"mcq","prompt_md":"Trace","options_json":["OnlyOne"],'
            '"solution_md":"Steps","expected_answer":"OnlyOne","source_timestamp_sec":10}]'
        )


def test_chunks_transcript_segments_into_25_minute_windows() -> None:
    """Segments spanning >25 minutes split cleanly into 1500-second windows."""
    segments = [
        {"start": 10.0, "end": 20.0, "text": "Intro to DFA"},
        {"start": 1490.0, "end": 1499.0, "text": "Minimization example"},
        {"start": 1520.0, "end": 1535.0, "text": "Myhill-Nerode theorem"},
        {"start": 3050.0, "end": 3070.0, "text": "Pumping lemma"},
    ]
    chunks = chunk_transcript_segments(segments, window_seconds=1500)
    assert len(chunks) == 3
    assert chunks[0].start_sec == 10
    assert "DFA" in chunks[0].text and "Minimization" in chunks[0].text
    assert chunks[1].start_sec == 1520
    assert "Myhill-Nerode" in chunks[1].text
    assert chunks[2].start_sec == 3050
