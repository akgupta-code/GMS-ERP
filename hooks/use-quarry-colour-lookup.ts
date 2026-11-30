"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useSessionUserId } from "@/components/providers/session-user-provider";
import { fetchQuarryColours } from "@/fetchers/master-values";
import { masterValueKeys } from "@/queries/master-values/keys";
import { MASTER_VALUE_STALE_TIME_MS } from "@/queries/master-values/use-quarry-colours";
import type { QuarryColour } from "@/types/master-value";

/**
 * Reads a quarry's colours once and returns its only colour, so a block draft can autofill a
 * single-colour quarry. Returns null when the quarry has no colour or more than one.
 */
export function useQuarryColourLookup() {
  const userId = useSessionUserId();
  const queryClient = useQueryClient();
  return useCallback(
    async (quarryId: string): Promise<QuarryColour | null> => {
      if (!quarryId) {
        return null;
      }
      try {
        const colours = await queryClient.fetchQuery({
          queryFn: ({ signal }) => fetchQuarryColours(userId, quarryId, signal),
          queryKey: masterValueKeys.quarryColours(userId, quarryId),
          staleTime: MASTER_VALUE_STALE_TIME_MS,
        });
        return colours.length === 1 ? colours[0] : null;
      } catch {
        return null;
      }
    },
    [queryClient, userId]
  );
}
