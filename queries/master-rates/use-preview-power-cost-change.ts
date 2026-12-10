import { useMutation, useQueryClient } from "@tanstack/react-query";
import { previewPowerCostChange } from "@/fetchers/master-rates";
import { masterRateKeys } from "@/queries/master-rates/keys";
import type { MasterRateSummary, PowerCostChangeInput } from "@/types/master-rate";

/**
 * The figures of a proposed power change. A preview writes nothing and is not cached. A refused
 * preview may mean the rows moved, so the histories are read again and the next review uses their
 * versions.
 */
export function usePreviewPowerCostChange(userId: string) {
  const queryClient = useQueryClient();
  return useMutation<MasterRateSummary, Error, PowerCostChangeInput>({
    mutationFn: (input) => previewPowerCostChange(userId, input),
    onError: () => queryClient.invalidateQueries({ queryKey: masterRateKeys.histories(userId) }),
  });
}
