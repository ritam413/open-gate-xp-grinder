/**
 * @file Ephemeral 60fps UI state store backed by Zustand (`src/store/uiStore.ts`).
 *
 * Strictly holds client-only presentation state: solve timer ticks, sound SFX
 * preference, confetti queue, and active theme. Remote database rows never
 * live here; read server data through TanStack Query hooks instead.
 */
import { create } from "zustand";

export type ConfettiKind = "pass" | "weak_hit" | "quest_complete" | "boss_defeated";

export interface ConfettiEvent {
  id: string;
  kind: ConfettiKind;
  label?: string;
}

export type ActiveTheme = "fiery-ocean" | "fiery-ocean-high-contrast";

export interface UiStoreState {
  activeQuestionId: string | null;
  secondsElapsed: number;
  isRunning: boolean;
  soundEnabled: boolean;
  confettiQueue: ConfettiEvent[];
  activeTheme: ActiveTheme;
  startTimer: (questionId: string) => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  tickTimer: (deltaSeconds?: number) => void;
  toggleSound: () => void;
  pushConfetti: (event: Omit<ConfettiEvent, "id">) => void;
  shiftConfetti: () => ConfettiEvent | undefined;
  clearConfetti: () => void;
  setActiveTheme: (theme: ActiveTheme) => void;
}

let confettiCounter = 0;

/**
 * Consume via narrow selectors (`useUiStore((s) => s.secondsElapsed)`) so
 * timer ticks never re-render unrelated cards or modals.
 */
export const useUiStore = create<UiStoreState>()((set, get) => ({
  activeQuestionId: null,
  secondsElapsed: 0,
  isRunning: false,
  soundEnabled: true,
  confettiQueue: [],
  activeTheme: "fiery-ocean",

  startTimer: (questionId) =>
    set((state) => ({
      activeQuestionId: questionId,
      // Reset elapsed seconds only when switching to a different question.
      secondsElapsed: state.activeQuestionId === questionId ? state.secondsElapsed : 0,
      isRunning: true,
    })),

  pauseTimer: () => set({ isRunning: false }),

  resetTimer: () => set({ activeQuestionId: null, secondsElapsed: 0, isRunning: false }),

  tickTimer: (deltaSeconds = 1) => {
    if (!get().isRunning || deltaSeconds <= 0) return;
    set((state) => ({ secondsElapsed: state.secondsElapsed + deltaSeconds }));
  },

  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),

  pushConfetti: (event) => {
    confettiCounter += 1;
    const item: ConfettiEvent = { ...event, id: `fx-${confettiCounter}` };
    set((state) => ({ confettiQueue: [...state.confettiQueue, item] }));
  },

  shiftConfetti: () => {
    const queue = get().confettiQueue;
    if (queue.length === 0) return undefined;
    const [head, ...rest] = queue;
    set({ confettiQueue: rest });
    return head;
  },

  clearConfetti: () => set({ confettiQueue: [] }),

  setActiveTheme: (theme) => set({ activeTheme: theme }),
}));
