/**
 * @file TanStack Query read hooks for profile, Weekly Boss, and quests.
 *
 * Server rows stay in TanStack Query cache (`query-cache.json`). Redux receives
 * reconciled snapshots after reads so RPG bars and badges match Postgres truth.
 */
import { useQuery } from "@tanstack/react-query";
import { supabaseClient } from "../lib/clients";
import { queryKeys } from "../lib/queryClient";
import type { BossEncounterRow, QuestWithQuestions, UserProfileRow } from "../lib/types";
import { reconcileBoss, reconcileProfile } from "../store/rpgSlice";
import { useAppDispatch } from "../store/store";

export { useSubmitAttemptMutation } from "./useSubmitAttempt";

/** Fetch the signed-in user's RPG profile and reconcile Redux presentation state. */
export function useUserProfile() {
  const dispatch = useAppDispatch();
  return useQuery<UserProfileRow | null>({
    queryKey: queryKeys.profile,
    enabled: Boolean(supabaseClient),
    queryFn: async () => {
      if (!supabaseClient) return null;
      const { data, error } = await supabaseClient.from("user_profiles").select("*").maybeSingle();
      if (error) throw error;
      const profile = (data as UserProfileRow | null) ?? null;
      if (profile) dispatch(reconcileProfile(profile));
      return profile;
    },
  });
}

/** Fetch the latest Weekly Boss encounter and reconcile Redux boss health state. */
export function useActiveBoss() {
  const dispatch = useAppDispatch();
  return useQuery<BossEncounterRow | null>({
    queryKey: queryKeys.boss,
    enabled: Boolean(supabaseClient),
    queryFn: async () => {
      if (!supabaseClient) return null;
      const { data, error } = await supabaseClient
        .from("boss_encounters")
        .select("*")
        .order("week_number", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      const boss = (data as BossEncounterRow | null) ?? null;
      dispatch(reconcileBoss(boss));
      return boss;
    },
  });
}

/** Fetch all quests with their nested pen-and-paper questions. */
export function useQuests() {
  return useQuery<QuestWithQuestions[]>({
    queryKey: queryKeys.quests,
    enabled: Boolean(supabaseClient),
    queryFn: async () => {
      if (!supabaseClient) return [];
      const { data, error } = await supabaseClient
        .from("quests")
        .select("*, questions(*)")
        .order("due_date", { ascending: false });
      if (error) throw error;
      return (data as QuestWithQuestions[] | null) ?? [];
    },
  });
}
