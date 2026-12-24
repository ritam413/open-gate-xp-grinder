import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import {
  calculateLevelAndRank,
  mapSubjectToAttribute,
} from "@gate/rpg-engine";
import {
  ATTEMPTS_MUTATION_SCOPE,
  createSafePersisterStorage,
  queryKeys,
} from "../../lib/queryClient";
import type {
  AttemptRpcResult,
  StreakSyncResult,
  UserProfileRow,
} from "../../lib/types";
import {
  clearPendingPreview,
  reconcileAttemptResult,
  reconcileBoss,
  reconcileProfile,
  reconcileStreakSync,
  resetRpgState,
  setPendingPreview,
} from "../rpgSlice";
import { createRpgStore } from "../store";
import { useUiStore } from "../uiStore";

const sampleProfile: UserProfileRow = {
  user_id: "user-1",
  iana_timezone: "Asia/Kolkata",
  last_active_date: "2026-12-23",
  last_penalty_date: null,
  total_xp: 2500,
  level: 5,
  rank_title: "Apprentice",
  combo_count: 2,
  last_combo_at: "2026-12-23T10:00:00Z",
  hp: 95,
  max_hp: 100,
  streak_days: 6,
  streak_freezes: 1,
  attributes: { Mind: 1000, Craft: 900, Discipline: 600 },
  worker_base_url: null,
};

describe("Stage 6 RPG engine reuse & Redux slice", () => {
  it("reconciles RPG state using @gate/rpg-engine and computes deterministic rank progression", () => {
    expect(mapSubjectToAttribute("Theory of Computation")).toBe("Mind");
    expect(calculateLevelAndRank(2500).rankTitle).toBe("Apprentice");

    const store = createRpgStore();
    store.dispatch(reconcileProfile(sampleProfile));
    const state = store.getState().rpg;

    expect(state.hydrated).toBe(true);
    expect(state.totalXp).toBe(2500);
    expect(state.level).toBe(5);
    expect(state.rankTitle).toBe("Apprentice");
    expect(state.attributes).toEqual({ Mind: 1000, Craft: 900, Discipline: 600 });
    expect(state.badges).toContain("rank_apprentice");
  });

  it("reconciles award_attempt_xp RPC results, updates boss HP, and unlocks combo/streak badges", () => {
    const store = createRpgStore();
    store.dispatch(reconcileProfile(sampleProfile));
    store.dispatch(
      reconcileBoss({
        id: "boss-1",
        user_id: "user-1",
        week_number: 202652,
        boss_name: "Automata Leviathan",
        weak_attribute: "Mind",
        hp_remaining: 56,
        hp_max: 500,
        defeated: false,
      }),
    );

    store.dispatch(
      setPendingPreview({ xpAwarded: 78, bossDamage: 56, isWeaknessHit: true }),
    );
    expect(store.getState().rpg.pendingPreview?.xpAwarded).toBe(78);

    const rpcResult: AttemptRpcResult = {
      idempotent: false,
      cooldown_active: false,
      xp_awarded: 78,
      boss_damage: 56,
      boss_hp_remaining: 0,
      quest_completed: true,
      quest_bonus_xp: 50,
      total_xp: 2628,
      level: 5,
      rank_title: "Apprentice",
      combo_count: 3,
      hp: 100,
      streak_days: 7,
    };

    store.dispatch(reconcileAttemptResult(rpcResult));
    const state = store.getState().rpg;

    expect(state.pendingPreview).toBeNull();
    expect(state.totalXp).toBe(2628);
    expect(state.comboCount).toBe(3);
    expect(state.hp).toBe(100);
    expect(state.streakDays).toBe(7);
    expect(state.bossHpRemaining).toBe(0);
    expect(state.bossDefeated).toBe(true);
    expect(state.badges).toEqual(
      expect.arrayContaining([
        "first_blood",
        "combo_3",
        "streak_7",
        "boss_slayer",
        "rank_apprentice",
      ]),
    );
  });

  it("clears optimistic preview on rollback and reconciles sync_daily_streak", () => {
    const store = createRpgStore();
    store.dispatch(reconcileProfile(sampleProfile));
    store.dispatch(
      setPendingPreview({ xpAwarded: 40, bossDamage: 25, isWeaknessHit: false }),
    );
    store.dispatch(clearPendingPreview());
    expect(store.getState().rpg.pendingPreview).toBeNull();

    const streakResult: StreakSyncResult = {
      status: "penalized",
      hp: 75,
      max_hp: 100,
      streak_days: 0,
      streak_freezes: 0,
      last_penalty_date: "2026-12-23",
      local_date: "2026-12-24",
    };
    store.dispatch(reconcileStreakSync(streakResult));
    const state = store.getState().rpg;

    expect(state.hp).toBe(75);
    expect(state.streakDays).toBe(0);
    expect(state.streakFreezes).toBe(0);
    expect(state.lastStreakStatus).toBe("penalized");

    store.dispatch(resetRpgState());
    expect(store.getState().rpg.hydrated).toBe(false);
    expect(store.getState().rpg.totalXp).toBe(0);
  });
});

describe("Stage 6 Zustand uiStore", () => {
  it("tracks 60fps solve timer, sound toggle, confetti queue, and theme", () => {
    useUiStore.getState().resetTimer();
    useUiStore.getState().clearConfetti();

    useUiStore.getState().startTimer("q-101");
    useUiStore.getState().tickTimer(1);
    useUiStore.getState().tickTimer(14);
    expect(useUiStore.getState().secondsElapsed).toBe(15);
    expect(useUiStore.getState().isRunning).toBe(true);
    expect(useUiStore.getState().activeQuestionId).toBe("q-101");

    useUiStore.getState().pauseTimer();
    useUiStore.getState().tickTimer(5);
    expect(useUiStore.getState().secondsElapsed).toBe(15);

    const prevSound = useUiStore.getState().soundEnabled;
    useUiStore.getState().toggleSound();
    expect(useUiStore.getState().soundEnabled).toBe(!prevSound);

    useUiStore.getState().pushConfetti({ kind: "weak_hit", label: "Weak Hit!" });
    expect(useUiStore.getState().confettiQueue).toHaveLength(1);
    const popped = useUiStore.getState().shiftConfetti();
    expect(popped?.kind).toBe("weak_hit");
    expect(useUiStore.getState().confettiQueue).toHaveLength(0);

    useUiStore.getState().setActiveTheme("fiery-ocean-high-contrast");
    expect(useUiStore.getState().activeTheme).toBe("fiery-ocean-high-contrast");
  });
});

describe("Stage 6 persisted QueryClient helpers", () => {
  it("swallows QuotaExceededError when persisting query-cache.json", async () => {
    const quotaError = new DOMException("Storage full", "QuotaExceededError");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const safeStorage = createSafePersisterStorage({
      getItem: vi.fn().mockResolvedValue(null),
      setItem: vi.fn().mockRejectedValue(quotaError),
      removeItem: vi.fn().mockResolvedValue(undefined),
    });

    await expect(safeStorage.setItem("k", "v")).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledOnce();
    warnSpy.mockRestore();
  });

  it("serializes offline attempt mutations under scope { id: 'attempts' }", async () => {
    expect(ATTEMPTS_MUTATION_SCOPE).toEqual({ id: "attempts" });
    expect(queryKeys.quests).toEqual(["quests"]);

    const order: string[] = [];
    const qc = new QueryClient();
    const m1 = qc
      .getMutationCache()
      .build(qc, {
        scope: ATTEMPTS_MUTATION_SCOPE,
        mutationFn: async () => {
          order.push("start-1");
          await new Promise((r) => setTimeout(r, 15));
          order.push("end-1");
          return 1;
        },
      });
    const m2 = qc
      .getMutationCache()
      .build(qc, {
        scope: ATTEMPTS_MUTATION_SCOPE,
        mutationFn: async () => {
          order.push("start-2");
          order.push("end-2");
          return 2;
        },
      });

    await Promise.all([m1.execute(undefined), m2.execute(undefined)]);
    expect(order).toEqual(["start-1", "end-1", "start-2", "end-2"]);
  });
});
