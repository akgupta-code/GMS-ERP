import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fetchMasterRatePeriodOn } from "@/fetchers/master-rates";
import { masterRateKeys } from "@/queries/master-rates/keys";
import type { MasterRatePeriod, RatedMasterKind } from "@/types/master-rate";

/**
 * The period that starts on a day, read when the day is older than the loaded pages. Resolves null
 * when no period starts there. Read fresh each time: it decides whether a change corrects a period.
 */
export function useMasterPeriodOn(userId: string, kind: RatedMasterKind, ownerId: string) {
  const queryClient = useQueryClient();
  return useCallback(
    async (day: string): Promise<MasterRatePeriod | null> => {
      const lookup = await queryClient.fetchQuery({
        queryFn: ({ signal }) => fetchMasterRatePeriodOn(userId, kind, ownerId, day, signal),
        queryKey: masterRateKeys.periodOn(userId, kind, ownerId, day),
        staleTime: 0,
      });
      return lookup.period;
    },
    [kind, ownerId, queryClient, userId]
  );
}
