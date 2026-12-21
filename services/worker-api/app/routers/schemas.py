"""Pydantic request/response models for Stage 4 video, transcript, and PYQ routes."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class VideoIngestRequest(BaseModel):
    """Request body for `POST /api/v1/videos/ingest`."""

    source_type: Literal["youtube", "local"]
    source_uri: str = Field(min_length=1)
    subject: str = Field(min_length=1)
    title: str = ""
    roadmap_id: str | None = None


class TranscriptIngestRequest(BaseModel):
    """Request body for `POST /api/v1/transcripts/ingest` (Colab/local segments)."""

    subject: str = Field(min_length=1)
    title: str = ""
    segments_json: list[dict[str, Any]] = Field(min_length=1)
    detected_language: str = "en"
    roadmap_id: str | None = None
    source_uri: str | None = None


class PyqSeedRequest(BaseModel):
    """Request body for `POST /api/v1/pyqs/seed`."""

    pyq_dir: str = Field(min_length=1)
