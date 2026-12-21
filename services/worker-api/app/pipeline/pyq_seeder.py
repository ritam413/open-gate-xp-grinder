"""GATE CSE 2010-2025 PYQ PDF extractor and per-subject Open Notebook seeder.

Purpose:
    Read official GATE CSE PYQ (Previous Year Question) PDFs from `ALLOWED_PYQ_DIRS`,
    classify each question block by subject, and upload subject digests into
    separate Open Notebook notebooks so generated problems match IIT GATE rigor.
"""

from __future__ import annotations

import re
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from pypdf import PdfReader

from app.pipeline.open_notebook import OpenNotebookClient
from app.pipeline.source_guard import validate_allowed_path

# Split multi-page exam papers at question headers (`Q.1`, `Q 12`) without consuming text.
_QUESTION_SPLIT_RE = re.compile(r"(?=(?:^|\n)\s*Q\.?\s*\d+\b)")
_SUBJECT_KEYWORDS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("Theory of Computation", ("dfa", "nfa", "turing", "pumping lemma", "context-free", "cfg", "decidable")),
    ("Operating Systems", ("page fault", "tlb", "deadlock", "semaphore", "scheduling", "paging", "fork")),
    ("Computer Networks", ("tcp", "udp", "subnet", "cidr", "arp", "csma", "sliding window", "routing")),
    ("Database Management Systems", ("sql", "b+ tree", "b-tree", "acid", "2pl", "serializability", "normal form")),
    ("Computer Organization", ("cache", "pipelining", "hazard", "alu", "addressing mode", "cpi", "associative")),
    ("Compiler Design", ("lexical", "lr(0)", "lalr", "first(", "follow(", "three-address", "syntax-directed")),
    ("Algorithms", ("dijkstra", "dynamic programming", "np-complete", "asymptotic", "bellman", "kruskal")),
    ("Data Structures", ("binary search tree", "avl", "heap", "linked list", "stack", "queue", "hashing")),
    ("Digital Logic", ("k-map", "karnaugh", "flip-flop", "multiplexer", "boolean", "twos complement")),
    ("Discrete Mathematics", ("poset", "lattice", "chromatic", "planar", "recurrence", "generating function")),
    ("Engineering Mathematics", ("eigenvalue", "eigenvector", "determinant", "bayes", "probability", "integral")),
    ("General Aptitude", ("synonym", "antonym", "sentence", "ratio", "percentage", "profit")),
)


@dataclass(frozen=True, slots=True)
class SeedSummary:
    """Summary returned after seeding a PYQ directory into Open Notebook."""

    files_scanned: int
    sources_uploaded: int
    subjects_seeded: tuple[str, ...]


def classify_gate_subject(text: str) -> str:
    """Score keyword hits and return the closest GATE CSE subject name."""
    lowered = text.lower()
    best_subject = "General CS"
    best_hits = 0
    for subject, keywords in _SUBJECT_KEYWORDS:
        hits = sum(1 for kw in keywords if kw in lowered)
        if hits > best_hits:
            best_hits = hits
            best_subject = subject
    return best_subject


def extract_pdf_text(pdf_path: Path) -> str:
    """Extract concatenated page text from a local GATE PYQ PDF."""
    reader = PdfReader(str(pdf_path))
    return "\n\n".join((page.extract_text() or "").strip() for page in reader.pages if page.extract_text())


async def seed_pyq_directory(
    pyq_dir: str | Path,
    *,
    allowed_pyq_dirs: Sequence[str | Path],
    client: OpenNotebookClient,
) -> SeedSummary:
    """Scan PYQ PDFs in `pyq_dir` and upload per-subject digests to Open Notebook."""
    safe_dir = Path(validate_allowed_path(str(pyq_dir), allowed_pyq_dirs))
    if not safe_dir.is_dir():
        raise ValueError(f"PYQ path is not a directory: {safe_dir}")

    pdfs = sorted(p for p in safe_dir.glob("*.pdf") if p.is_file())
    notebook_cache: dict[str, str] = {}
    subjects_seen: set[str] = set()
    sources_uploaded = 0

    for pdf_path in pdfs:
        text = extract_pdf_text(pdf_path)
        if not text.strip():
            continue
        buckets: dict[str, list[str]] = defaultdict(list)
        for block in (b.strip() for b in _QUESTION_SPLIT_RE.split(text) if b.strip()):
            buckets[classify_gate_subject(block)].append(block)

        for subject, items in buckets.items():
            nb_name = f"GATE PYQ - {subject}"
            if nb_name not in notebook_cache:
                notebook_cache[nb_name] = await client.ensure_notebook(
                    nb_name, description=f"Official GATE CSE PYQs for {subject}"
                )
            # Bundle all questions for one (paper, subject) pair to avoid noisy per-question uploads.
            digest = f"# {pdf_path.stem}: {subject}\n\n" + "\n\n---\n\n".join(items)
            await client.upload_source(
                notebook_cache[nb_name],
                title=f"{pdf_path.stem} ({subject})",
                content=digest,
                filename=f"{pdf_path.stem}_{subject.lower().replace(' ', '_')}.md",
            )
            subjects_seen.add(subject)
            sources_uploaded += 1

    return SeedSummary(len(pdfs), sources_uploaded, tuple(sorted(subjects_seen)))
