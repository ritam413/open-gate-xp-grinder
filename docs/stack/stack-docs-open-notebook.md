# Open Notebook REST API Docs (Pulled via Firecrawl from `lfnovo/open-notebook`)

Base URL: `http://127.0.0.1:5055/api` (Swagger `/docs`, ReDoc `/redoc`).
Optional auth header if `OPEN_NOTEBOOK_PASSWORD` is set: `Authorization: Bearer <password>`.

## Key Endpoints
- **Notebooks:** `/api/notebooks`, `/api/notebooks/{id}/sources/{source_id}`
- **Sources:** `/api/sources` (multipart upload or URL, `async_processing=true`), `/api/sources/{id}/status`, `/api/sources/{id}/insights`
- **Notes & Insights:** `/api/notes`, `/api/insights/{id}`
- **Chat (2-Step Context Contract):**
  1. `POST /api/chat/context` with `{"notebook_id": "...", "context_config": {"sources": {"source:...": "full content"}, "notes": {}}}` -> returns `context` object.
  2. `POST /api/chat/execute` (or `/api/chat/execute/stream` for SSE) passing that returned `context` object.
- **Transformations:** `/api/transformations`, `/api/transformations/execute`
- **Search / Ask:** `/api/search`, `/api/search/ask`
- **Models & Credentials:** `/api/models`, `/api/credentials`
