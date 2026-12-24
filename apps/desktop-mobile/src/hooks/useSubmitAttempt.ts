/**
 * @file Serialized offline-safe mutation hook for `award_attempt_xp()` RPC calls.
 *
 * Uses `scope: { id: "attempts" }` so queued offline replays execute in order
 * with their original `client_mutation_id`, preventing duplicate XP or lost combos.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { calculateAttemptRewards } from "@gate/rpg-engine";
import { supabaseClient } from "../lib/clients";
import { ATTEMPTS_MUTATION_SCOPE, queryKeys } from "../lib/queryClient";
import type {
  AttemptRpcResult,
  QuestWithQuestions,
  SubmitAttemptVariables,
} from "../lib/types";
import {
  clearPendingPreview,
  reconcileAttemptResult,
  setPendingPreview,
} from "../store/rpgSlice";
import { useAppDispatch, useAppSelector } from "../store/store";
import { useUiStore } from "../store/uiStore";

interface AttemptMutationContext {
  previous?: QuestWithQuestions[];
}

/** Submit a pen-and-paper attempt with optimistic preview and Postgres RPC reconciliation. */
export function useSubmitAttemptMutation() {
  const qc = useQueryClient();
  const dispatch = useAppDispatch();
  const comboCount = useAppSelector((s) => s.rpg.comboCount);
  const bossWeakAttribute = useAppSelector((s) => s.rpg.bossWeakAttribute);

  return useMutation<AttemptRpcResult, Error, SubmitAttemptVariables, AttemptMutationContext>({
    mutationKey: ["submit-attempt"],
    scope: ATTEMPTS_MUTATION_SCOPE,
    mutationFn: async (vars) => {
      if (!supabaseClient) {
        throw new Error("Supabase is not configured in local preview mode.");
      }
      const { data, error } = await supabaseClient.rpc("award_attempt_xp", {
        p_question_id: vars.questionId,
        p_client_mutation_id: vars.clientMutationId,
        p_rating: vars.rating,
        p_solve_seconds: vars.solveSeconds,
        p_mistake_tag: vars.mistakeTag ?? null,
      });
      if (error) throw error;
      return data as AttemptRpcResult;
    },
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: queryKeys.quests });
      const previous = qc.getQueryData<QuestWithQuestions[]>(queryKeys.quests);
      // Instant UI preview only; Postgres RPC remains the source of XP truth.
      const preview = calculateAttemptRewards({
        rating: vars.rating,
        questXpReward: vars.questXpReward,
        questionAttribute: vars.questionAttribute,
        bossWeakAttribute,
        comboCount,
        solveSeconds: vars.solveSeconds,
      });
      dispatch(
        setPendingPreview({
          xpAwarded: preview.xpAwarded,
          bossDamage: preview.bossDamage,
          isWeaknessHit: preview.isWeaknessHit,
        }),
      );
      if (vars.rating !== "failed") {
        useUiStore.getState().pushConfetti({
          kind: preview.isWeaknessHit ? "weak_hit" : "pass",
          label: preview.isWeaknessHit ? "Weakness Hit!" : undefined,
        });
      }
      return { previous };
    },
    onSuccess: (result) => {
      dispatch(reconcileAttemptResult(result));
      if (result.quest_completed) {
        useUiStore.getState().pushConfetti({ kind: "quest_complete", label: "Quest Complete!" });
      }
    },
    onError: (_err, _vars, ctx) => {
      dispatch(clearPendingPreview());
      if (ctx?.previous) qc.setQueryData(queryKeys.quests, ctx.previous);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.quests });
      void qc.invalidateQueries({ queryKey: queryKeys.profile });
      void qc.invalidateQueries({ queryKey: queryKeys.boss });
    },
  });
}
