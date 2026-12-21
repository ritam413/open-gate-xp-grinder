"""Unit tests for Stage 4 SSRF/path-hardened Whisper transcription pipeline.

Purpose:
    Verify UNC path rejection, path-traversal blocking outside `ALLOWED_LECTURE_DIRS`,
    YouTube HTTPS/host/private-IP SSRF guards, 16kHz mono WAV extraction, Hinglish
    `faster-whisper` transcription, and explicit CUDA/RAM cleanup on exit or error.

Boundaries:
    Mocks subprocess calls (`ffmpeg`, `yt-dlp`), DNS (`socket.getaddrinfo`), and
    `faster_whisper.WhisperModel` so tests run fast without GPU or network access.
"""

from __future__ import annotations

import socket
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

from app.pipeline.transcriber import (
    GATE_HINGLISH_PROMPT,
    TranscriptResult,
    transcribe_source,
    validate_source_input,
)


def _mock_public_dns(*_args: object, **_kwargs: object) -> list[tuple[object, ...]]:
    """Return a public IPv4 address tuple matching `socket.getaddrinfo`."""
    return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("142.250.190.78", 443))]


def _mock_private_dns(*_args: object, **_kwargs: object) -> list[tuple[object, ...]]:
    """Return a loopback IPv4 address tuple simulating DNS rebinding / SSRF."""
    return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 443))]


def test_rejects_unc_path_traversal_and_localhost_ssrf(tmp_path: Path) -> None:
    """UNC shares, `..` traversal outside allowed dirs, and private-IP URLs raise ValueError."""
    with pytest.raises(ValueError, match="UNC"):
        validate_source_input("local", r"\\attacker.example\share\a.mp4", [tmp_path])

    with pytest.raises(ValueError, match="allowed"):
        validate_source_input("local", str(tmp_path / ".." / ".env"), [tmp_path])

    with pytest.raises(ValueError, match="https"):
        validate_source_input("youtube", "http://127.0.0.1:5055/api/notebooks", [tmp_path])

    with pytest.raises(ValueError, match="host"):
        validate_source_input("youtube", "https://169.254.169.254/latest/meta-data", [tmp_path])

    with patch("app.pipeline.transcriber.socket.getaddrinfo", side_effect=_mock_private_dns):
        with pytest.raises(ValueError, match="private|non-public"):
            validate_source_input("youtube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", [tmp_path])


def test_accepts_allowed_local_file_and_public_youtube_url(tmp_path: Path) -> None:
    """Allowed local paths and public-IP allowlisted YouTube URLs pass validation."""
    lecture = tmp_path / "toc_dfa.mp4"
    lecture.write_bytes(b"fake-video")

    assert validate_source_input("local", str(lecture), [tmp_path]) == str(lecture.resolve())

    with patch("app.pipeline.transcriber.socket.getaddrinfo", side_effect=_mock_public_dns):
        url = "https://www.youtube.com/watch?v=abc123XYZ"
        assert validate_source_input("youtube", url, [tmp_path]) == url


def test_transcribe_local_extracts_16khz_wav_runs_whisper_and_cleans_up(tmp_path: Path) -> None:
    """Local transcription runs ffmpeg 16kHz mono WAV, Whisper VAD+Hinglish prompt, and gc cleanup."""
    lecture = tmp_path / "os_paging.mp4"
    lecture.write_bytes(b"video-bytes")

    fake_segments = [
        SimpleNamespace(start=0.0, end=12.5, text="Aaj hum paging aur TLB padhenge."),
        SimpleNamespace(start=12.5, end=28.0, text="Page fault rate directly impacts EAT."),
    ]
    fake_info = SimpleNamespace(language="hi")
    mock_model = MagicMock()
    mock_model.transcribe.return_value = (iter(fake_segments), fake_info)

    def fake_run(cmd: list[str], **_kwargs: object) -> SimpleNamespace:
        if Path(cmd[0]).name.startswith("ffmpeg"):
            Path(cmd[-1]).write_bytes(b"RIFF-16k")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    with (
        patch("app.pipeline.transcriber.subprocess.run", side_effect=fake_run) as mock_run,
        patch("app.pipeline.transcriber._load_whisper_model", return_value=mock_model) as mock_loader,
        patch("app.pipeline.transcriber.release_whisper_resources") as mock_release,
    ):
        result = transcribe_source(
            "local",
            str(lecture),
            allowed_dirs=[tmp_path],
            model_size="large-v3-turbo",
        )

    assert isinstance(result, TranscriptResult)
    assert result.detected_language == "hi"
    assert len(result.segments) == 2
    assert "[00:00]" in result.transcript_md
    assert "TLB" in result.transcript_md

    ffmpeg_cmd = mock_run.call_args_list[0].args[0]
    assert "-ac" in ffmpeg_cmd and "1" in ffmpeg_cmd
    assert "-ar" in ffmpeg_cmd and "16000" in ffmpeg_cmd

    mock_loader.assert_called_once_with("large-v3-turbo", device="auto", compute_type="int8")
    _, kw = mock_model.transcribe.call_args
    assert kw["vad_filter"] is True
    assert kw["initial_prompt"] == GATE_HINGLISH_PROMPT
    mock_release.assert_called_once()


def test_transcribe_youtube_uses_https_proto_and_releases_on_error(tmp_path: Path) -> None:
    """YouTube download passes `--proto https` and `finally` still releases Whisper resources on failure."""
    mock_model = MagicMock()
    mock_model.transcribe.side_effect = RuntimeError("CUDA OOM")

    def fake_run(cmd: list[str], **_kwargs: object) -> SimpleNamespace:
        exe = Path(cmd[0]).name
        if exe.startswith("yt-dlp"):
            out_tpl = cmd[cmd.index("-o") + 1]
            Path(out_tpl.replace("%(ext)s", "m4a")).write_bytes(b"audio")
        elif exe.startswith("ffmpeg"):
            Path(cmd[-1]).write_bytes(b"RIFF-16k")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    with (
        patch("app.pipeline.transcriber.socket.getaddrinfo", side_effect=_mock_public_dns),
        patch("app.pipeline.transcriber.subprocess.run", side_effect=fake_run) as mock_run,
        patch("app.pipeline.transcriber._load_whisper_model", return_value=mock_model),
        patch("app.pipeline.transcriber.release_whisper_resources") as mock_release,
    ):
        with pytest.raises(RuntimeError, match="CUDA OOM"):
            transcribe_source(
                "youtube",
                "https://youtu.be/abc123XYZ",
                allowed_dirs=[tmp_path],
            )

    yt_cmd = mock_run.call_args_list[0].args[0]
    assert "--proto" in yt_cmd and "https" in yt_cmd
    mock_release.assert_called_once()
