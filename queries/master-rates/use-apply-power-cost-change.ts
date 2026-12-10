import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applyPowerCostChange } from "@/fetchers/master-rates";
import { invalidateWrite } from "@/queries/invalidation";
import { masterRateKeys } from "@/queries/master-rates/keys";
import type { MasterRateSummary, PowerCostApplyInput } from "@/types/master-rate";

/**
 * Saves a previewed power change. On success it refreshes every read a rate can move: the masters,
 * the histories and schedules, the entry lists and overviews, lots, inventory, sales and sale costs.
 * A refused save (a stale version or a changed guard) also re-reads the histories, so the next
 * review sends the versions the database now holds.
 */
export function useApplyPowerCostChange(userId: string) {
  const queryClient = useQueryClient();
  return useMutation<MasterRateSummary, Error, PowerCostApplyInput>({
    mutationFn: (input) => applyPowerCostChange(userId, input),
    onError: () => queryClient.invalidateQueries({ queryKey: masterRateKeys.histories(userId) }),
    onSuccess: () => invalidateWrite(queryClient, "masterRate", userId),
  });
}
