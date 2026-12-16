# FastAPI & faster-whisper Reference Docs (Pulled via Context7)

## FastAPI (`/websites/fastapi_tiangolo`)
### CORS Middleware
```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://tauri.localhost", "tauri://localhost", "http://localhost:1420"],
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
```
### Server-Sent Events (`EventSourceResponse` / `text/event-stream`)
FastAPI supports `response_class=EventSourceResponse` on generators yielding SSE events (`media_type="text/event-stream"`, `charset="utf-8"`).

## faster-whisper (`/systran/faster-whisper`)
`WhisperModel.transcribe()` key parameters for Hindi / Hinglish / English:
- `language: Optional[str] = None` (auto-detects in first 30s; or pass `"hi"` / `"en"`)
- `vad_filter: bool = True` (Silero VAD skips silent board-writing pauses)
- `initial_prompt: Optional[str]` (seed GATE CS/EC Hinglish technical vocabulary)
- `condition_on_previous_text: bool = True` (set `False` if hallucination loops appear)
- `word_timestamps: bool = False` (or `True` for exact word timing)
- Returns `(Iterable[Segment], TranscriptionInfo)` — lazy generator executed on iteration.
