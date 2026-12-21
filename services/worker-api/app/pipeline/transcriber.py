"""SSRF- and path-hardened lecture media -> 16kHz WAV -> faster-whisper pipeline.

Purpose:
    Validate local lecture paths and YouTube URLs, normalize audio to 16kHz
    mono WAV via `ffmpeg`, transcribe HI/EN/Hinglish lectures with Silero VAD
    (Voice Activity Detection, skips silent board-writing pauses), and free
    CUDA (NVIDIA GPU memory pool) allocations deterministically in `finally`.
"""

from __future__ import annotations

import gc
import socket
import subprocess
import tempfile
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.pipeline.source_guard import validate_allowed_path, validate_youtube_url

# Bias Whisper toward GATE CSE English terms so Hinglish speech doesn't drift into Urdu script.
GATE_HINGLISH_PROMPT = (
    "GATE CSE lecture in Hindi, Hinglish, and English: DFA, NFA, Turing machine, "
    "Chomsky hierarchy, OS deadlock, Banker's algorithm, paging, TLB, B+ tree, "
    "ACID, 2PL, pipelining, cache hit ratio, Dijkstra, dynamic programming, eigenvalues."
)


@dataclass(frozen=True, slots=True)
class TranscriptResult:
    """Structured output returned by `transcribe_source`."""
    detected_language: str
    transcript_md: str
    segments: list[dict[str, Any]]


def validate_source_input(source_type: str, source_uri: str, allowed_dirs: Sequence[str | Path]) -> str:
    """Validate and normalize a `local`, `upload`, or `youtube` lecture source."""
    uri = source_uri.strip()
    if not uri or "\x00" in uri:
        raise ValueError("Source URI cannot be empty")
    if source_type in ("local", "upload"):
        return validate_allowed_path(uri, allowed_dirs)
    if source_type == "youtube":
        return validate_youtube_url(uri, resolver=socket.getaddrinfo)
    raise ValueError(f"Unsupported source_type: {source_type}")


def transcribe_source(
    source_type: str, source_uri: str, *, allowed_dirs: Sequence[str | Path],
    model_size: str = "large-v3-turbo", device: str = "auto", compute_type: str = "int8",
) -> TranscriptResult:
    """Extract 16kHz mono WAV and run Hinglish-prompted `faster-whisper`."""
    safe_uri = validate_source_input(source_type, source_uri, allowed_dirs)
    model: Any = None
    try:
        with tempfile.TemporaryDirectory(prefix="gate_whisper_") as tmp:
            wav_path = _prepare_wav(source_type, safe_uri, Path(tmp))
            model = _load_whisper_model(model_size, device=device, compute_type=compute_type)
            # Disable `condition_on_previous_text` to stop Hinglish loop hallucinations after pauses.
            raw_segments, info = model.transcribe(
                str(wav_path), vad_filter=True, initial_prompt=GATE_HINGLISH_PROMPT, condition_on_previous_text=False,
            )
            segments = [
                {"start": round(float(s.start), 2), "end": round(float(s.end), 2), "text": s.text.strip()}
                for s in raw_segments if s.text.strip()
            ]
            lines = [f"[{_format_ts(s['start'])}] {s['text']}" for s in segments]
            return TranscriptResult(getattr(info, "language", None) or "unknown", "\n".join(lines), segments)
    finally:
        # Always drop model weights and clear GPU cache even if transcription crashes mid-video.
        release_whisper_resources(model)


def _prepare_wav(source_type: str, safe_uri: str, work_dir: Path) -> Path:
    """Fetch remote audio if needed and convert media to 16kHz mono PCM WAV."""
    media_path = Path(safe_uri)
    if source_type == "youtube":
        # `--proto https` blocks insecure protocols and `--` stops URL flag injection.
        subprocess.run(
            ["yt-dlp", "--no-playlist", "--proto", "https", "-f", "bestaudio/best", "-o", str(work_dir / "source.%(ext)s"), "--", safe_uri],
            check=True, capture_output=True, text=True, timeout=600,
        )
        matches = list(work_dir.glob("source.*"))
        if not matches:
            raise RuntimeError("yt-dlp did not produce an audio file")
        media_path = matches[0]
    wav_path = work_dir / "audio_16k.wav"
    # Whisper expects 16kHz mono 16-bit PCM (`pcm_s16le`) without video streams (`-vn`).
    subprocess.run(["ffmpeg", "-y", "-i", str(media_path), "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(wav_path)], check=True, capture_output=True, text=True, timeout=600)
    return wav_path


def _load_whisper_model(model_size: str, *, device: str, compute_type: str) -> Any:
    """Instantiate `faster_whisper.WhisperModel` lazily so tests run without weights."""
    from faster_whisper import WhisperModel
    return WhisperModel(model_size, device=device, compute_type=compute_type)


def release_whisper_resources(model: Any) -> None:
    """Drop model references and reclaim CPU/CUDA memory after transcription."""
    del model
    gc.collect()
    try:
        import torch
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
    except ImportError:
        pass


def _format_ts(seconds: float) -> str:
    """Format fractional seconds as `MM:SS` (or `HH:MM:SS` when >= 1 hour)."""
    total = max(0, int(seconds))
    mins, secs = divmod(total, 60)
    hours, mins = divmod(mins, 60)
    return f"{hours:02d}:{mins:02d}:{secs:02d}" if hours else f"{mins:02d}:{secs:02d}"
