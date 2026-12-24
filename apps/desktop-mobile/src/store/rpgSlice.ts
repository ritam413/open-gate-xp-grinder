/**
 * @file Deterministic RPG presentation slice reconciled from Postgres RPC responses.
 *
 * Never acts as an independent XP authority; only server snapshots mutate
 * progression fields, with `pendingPreview` strictly for transient feedback.
 */
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type {
  AttemptRpcResult,
  BossEncounterRow,
  StreakSyncResult,
  UserProfileRow,
} from "../lib/types";
import {
  applyLevelProgress,
  deriveBadges,
  initialRpgState,
  type PendingAttemptPreview,
} from "./rpgState";

export type { PendingAttemptPreview, RpgState } from "./rpgState";

export const rpgSlice = createSlice({
  name: "rpg",
  initialState: initialRpgState,
  reducers: {
    reconcileProfile(state, action: PayloadAction<UserProfileRow>) {
      const p = action.payload;
      state.hydrated = true;
      applyLevelProgress(state, p.total_xp);
      state.comboCount = p.combo_count;
      state.hp = p.hp;
      state.maxHp = p.max_hp;
      state.streakDays = p.streak_days;
      state.streakFreezes = p.streak_freezes;
      state.attributes = { ...p.attributes };
      state.badges = deriveBadges(state);
    },

    reconcileBoss(state, action: PayloadAction<BossEncounterRow | null>) {
      const b = action.payload;
      if (!b) {
        state.bossName = null;
        state.bossWeekNumber = null;
        state.bossWeakAttribute = null;
        state.bossHpRemaining = null;
        state.bossHpMax = null;
        state.bossDefeated = false;
        return;
      }
      state.bossName = b.boss_name;
      state.bossWeekNumber = b.week_number;
      state.bossWeakAttribute = b.weak_attribute;
      state.bossHpRemaining = b.hp_remaining;
      state.bossHpMax = b.hp_max;
      state.bossDefeated = b.defeated || b.hp_remaining <= 0;
      state.badges = deriveBadges(state);
    },

    setPendingPreview(state, action: PayloadAction<PendingAttemptPreview>) {
      state.pendingPreview = action.payload;
    },

    clearPendingPreview(state) {
      state.pendingPreview = null;
    },

    reconcileAttemptResult(state, action: PayloadAction<AttemptRpcResult>) {
      const r = action.payload;
      state.hydrated = true;
      state.pendingPreview = null;
      applyLevelProgress(state, r.total_xp);
      state.comboCount = r.combo_count;
      state.hp = r.hp;
      state.streakDays = r.streak_days;
      if (typeof r.boss_hp_remaining === "number") {
        state.bossHpRemaining = r.boss_hp_remaining;
        state.bossDefeated = r.boss_hp_remaining <= 0;
      }
      state.badges = deriveBadges(state, r.xp_awarded);
    },

    reconcileStreakSync(state, action: PayloadAction<StreakSyncResult>) {
      const s = action.payload;
      state.hp = s.hp;
      state.maxHp = s.max_hp;
      state.streakDays = s.streak_days;
      state.streakFreezes = s.streak_freezes;
      state.lastStreakStatus = s.status;
    },

    resetRpgState: () => initialRpgState,
  },
});

export const {
  reconcileProfile,
  reconcileBoss,
  setPendingPreview,
  clearPendingPreview,
  reconcileAttemptResult,
  reconcileStreakSync,
  resetRpgState,
} = rpgSlice.actions;

export const rpgReducer = rpgSlice.reducer;
