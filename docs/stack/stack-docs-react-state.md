# React State Stack Reference Docs (Pulled via Context7: TanStack Query, Zustand, Redux Toolkit)

## 1. TanStack Query v5 (`/tanstack/query`) — Server State + Optimistic Mutations + Persistence
```tsx
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'

const queryClient = new QueryClient({
  defaultOptions: { queries: { gcTime: 24 * 60 * 60 * 1000 } },
})

const persister = createAsyncStoragePersister({ storage: tauriAsyncStorage })
```
Optimistic mutation pattern (`onMutate` -> `onError` rollback -> `onSettled` invalidate):
```tsx
useMutation({
  mutationFn: submitAttempt,
  onMutate: async (vars) => {
    await queryClient.cancelQueries({ queryKey: ['quests'] })
    const previous = queryClient.getQueryData(['quests'])
    queryClient.setQueryData(['quests'], (old) => /* optimistic update */ old)
    return { previous }
  },
  onError: (_err, _vars, ctx) => {
    queryClient.setQueryData(['quests'], ctx?.previous)
  },
  onSettled: () => {
    queryClient.invalidateQueries({ queryKey: ['quests'] })
  },
})
```

## 2. Zustand (`/pmndrs/zustand`) — Ephemeral 60fps UI & Audio State
Use `create<State>()(...)` with slices (`StateCreator`) and optional `persist` + `version`/`migrate`:
```ts
import { create } from 'zustand'
import { devtools, persist, createJSONStorage } from 'zustand/middleware'

export const useUiStore = create<UiState>()(
  devtools(
    persist(
      (set) => ({
        soundEnabled: true,
        toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
      }),
      { name: 'gate-ui-storage', storage: createJSONStorage(() => localStorage), version: 1 }
    )
  )
)
```

## 3. Redux Toolkit (`/reduxjs/redux-toolkit`) — Deterministic RPG Presentation Engine
```ts
import { configureStore, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'

export const rpgSlice = createSlice({
  name: 'rpg',
  initialState: { totalXp: 0, comboCount: 0 },
  reducers: {
    reconcileFromServer(state, action: PayloadAction<{ totalXp: number; comboCount: number }>) {
      state.totalXp = action.payload.totalXp
      state.comboCount = action.payload.comboCount
    },
  },
})

export const store = configureStore({ reducer: { rpg: rpgSlice.reducer } })
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
```
