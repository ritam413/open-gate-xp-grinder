"""Path traversal, UNC share, and YouTube DNS SSRF validation guards.

Purpose:
    Centralize safe path and URL checks shared by `transcriber.py` and
    `pyq_seeder.py` so files stay inside `ALLOWED_*_DIRS` and remote URLs
    cannot trigger SSRF (Server-Side Request Forgery, probing local/LAN hosts).
"""

from __future__ import annotations

import ipaddress
import socket
from collections.abc import Callable, Sequence
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

_YOUTUBE_HOSTS = frozenset({"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"})


def validate_allowed_path(raw_path: str, allowed_dirs: Sequence[str | Path]) -> str:
    """Reject UNC network shares, null bytes, and paths escaping `allowed_dirs`."""
    cleaned = raw_path.strip()
    if not cleaned or "\x00" in cleaned:
        raise ValueError("Path cannot be empty")
    # Block UNC (Windows network share) prefixes so workers never leak NTLM hashes to SMB shares.
    if cleaned.startswith("\\\\") or cleaned.startswith("//"):
        raise ValueError("UNC network paths are forbidden")
    if not allowed_dirs:
        raise ValueError("No allowed directories configured")
    # Resolve symlinks and `..` segments before testing containment against allowed roots.
    candidate = Path(cleaned).resolve()
    if not any(candidate.is_relative_to(Path(d).resolve()) for d in allowed_dirs):
        raise ValueError("Path escapes allowed directories")
    return str(candidate)


def validate_youtube_url(
    uri: str,
    *,
    resolver: Callable[..., list[tuple[Any, ...]]] = socket.getaddrinfo,
) -> str:
    """Enforce HTTPS, YouTube host allowlist, and non-private DNS resolution."""
    parsed = urlsplit(uri.strip())
    if parsed.scheme.lower() != "https":
        raise ValueError("YouTube source must use https scheme")
    host = (parsed.hostname or "").lower()
    if host not in _YOUTUBE_HOSTS:
        raise ValueError(f"Unsupported YouTube host: {host}")
    # Check resolved DNS IPs too so DNS rebinding cannot point an allowed host at localhost/LAN.
    for info in resolver(host, 443, type=socket.SOCK_STREAM):
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global or ip.is_private or ip.is_loopback or ip.is_link_local:
            raise ValueError(f"Refusing non-public DNS address for {host}")
    return uri.strip()
