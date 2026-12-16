# Supabase JS v2 & Auth Reference Docs (Pulled via Context7 `/supabase/supabase-js`)

## Browser / Tauri PKCE Client Configuration
`flowType` defaults to `'implicit'`, so PKCE must be explicitly enabled along with a custom `storage` adapter (e.g., `tauri-plugin-store`):
```ts
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    flowType: 'pkce',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    storage: tauriStoreAdapter,
  },
})
```

## Realtime (`postgres_changes`)
Subscribe only to lightweight status/progress tables (`video_jobs`, `study_roadmap`, `boss_encounters`), never large text blobs:
```ts
const channel = supabase
  .channel('db-changes')
  .on(
    'postgres_changes',
    { event: 'UPDATE', schema: 'public', table: 'video_jobs', filter: `id=eq.${jobId}` },
    (payload) => console.log('Job updated:', payload.new)
  )
  .subscribe((status) => {
    if (status === 'SUBSCRIBED') console.log('Subscribed!')
  })
```
