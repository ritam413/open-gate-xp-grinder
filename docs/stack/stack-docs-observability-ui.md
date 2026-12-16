# Observability & UI Rendering Docs (Pulled via Context7: Sentry, structlog, PostHog, KaTeX, Motion)

## 1. Sentry Python (`/getsentry/sentry-python`)
In Sentry Python 3.x, `send_default_pii` was replaced by `data_collection` and `before_send`:
```python
import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration

sentry_sdk.init(
    dsn=SENTRY_DSN,
    integrations=[FastApiIntegration()],
    data_collection={
        "user_info": False,
        "http_bodies": [],
        "http_headers": {"request": {"mode": "denylist", "terms": ["authorization", "cookie"]}},
    },
    before_send=scrub_sentry_event,
)
```

## 2. Sentry React (`/getsentry/sentry-docs`)
```tsx
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: SENTRY_DSN,
  beforeSend(event) {
    if (event.user) delete event.user.email;
    return event;
  },
});

<Sentry.ErrorBoundary fallback={<ErrorFallback />} beforeCapture={(scope) => scope.setTag("section", "arena")}>
  <PaperSolveArena />
</Sentry.ErrorBoundary>
```

## 3. structlog (`/hynek/structlog`)
Use `structlog.contextvars.merge_contextvars` as the first processor + `bind_contextvars(request_id=..., job_id=...)` + `JSONRenderer()`. Note: in hybrid sync/async Starlette/FastAPI apps, keep `contextvars` inside `async` contexts.

## 4. PostHog JS (`/posthog/posthog-js`)
```ts
import posthog from 'posthog-js'
posthog.init(POSTHOG_KEY, { api_host: POSTHOG_HOST })
posthog.capture('attempt_rated', { rating: 'easy', subject: 'TOC' })
```

## 5. KaTeX (`/katex/katex`) & Motion (`/websites/motion_dev`)
- KaTeX: `katex.renderToString(tex, { displayMode: true, throwOnError: false, errorColor: "#cc0000" })` — escape `&`, `<`, `>` on error strings.
- Motion: `<AnimatePresence>` + `<motion.div transition={{ type: "spring", visualDuration: 0.4, bounce: 0.25 }} />`.
