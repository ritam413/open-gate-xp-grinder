"""Map GATE CSE subjects to Forge RPG attributes (`Mind`, `Craft`, `Discipline`).

Purpose:
    Mirror `@gate/rpg-engine`'s `subjectMapper.ts` on the worker so generated
    `quests` rows carry the exact attribute expected by RPG RPCs and Boss fights.
"""

from __future__ import annotations

_CRAFT_HINTS = ("algorithm", "algo", "data structure", "dsa", "c programming", "programming", "ds")
_DISCIPLINE_HINTS = ("discrete", "engineering math", "engg math", "math", "aptitude", "linear algebra", "probability")


def map_subject_to_attribute(subject: str) -> str:
    """Return `'Mind'`, `'Craft'`, or `'Discipline'` for a GATE CSE subject name."""
    low = subject.strip().lower()
    if any(hint in low for hint in _CRAFT_HINTS):
        return "Craft"
    if any(hint in low for hint in _DISCIPLINE_HINTS):
        return "Discipline"
    return "Mind"
