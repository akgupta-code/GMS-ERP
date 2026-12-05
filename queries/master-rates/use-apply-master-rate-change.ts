import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applyMasterRateChange } from "@/fetchers/master-rates";
import { invalidateWrite } from "@/queries/invalidation";
import { masterRateKeys } from "@/queries/master-rates/keys";
import type { MasterRateApplyInput, MasterRateSummary, RatedMasterKind } from "@/types/master-rate";

interface ApplyMasterRateChangeVariables {
  input: MasterRateApplyInput;
  kind: RatedMasterKind;
  ownerId: string;
}

/**
 * Saves a previewed change. On success it refreshes every read a rate can move: the masters, the
 * histories and schedules, the entry lists and overviews, lots, inventory, sales and sale costs. A
 * refused save (a stale version or a changed guard) also re-reads the histories, so the next review
 * sends the versions the database now holds.
 */
export function useApplyMasterRateChange(userId: string) {
  const queryClient = useQueryClient();
  return useMutation<MasterRateSummary, Error, ApplyMasterRateChangeVariables>({
    mutationFn: ({ input, kind, ownerId }) => applyMasterRateChange(userId, kind, ownerId, input),
    onError: () => queryClient.invalidateQueries({ queryKey: masterRateKeys.histories(userId) }),
    onSuccess: () => invalidateWrite(queryClient, "masterRate", userId),
  });
}
