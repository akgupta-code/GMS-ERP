import { useQuery } from "@tanstack/react-query";
import { fetchQuarryColours } from "@/fetchers/master-values";
import { masterValueKeys } from "@/queries/master-values/keys";

/** A quarry's colours change only on a deliberate master write, so they stay fresh for a minute. */
export const MASTER_VALUE_STALE_TIME_MS = 60_000;

/** One quarry's colours; nothing is read until a quarry is chosen. */
export function useQuarryColours(userId: string, quarryId: string | null | undefined) {
  return useQuery({
    enabled: Boolean(quarryId),
    queryFn: ({ signal }) => fetchQuarryColours(userId, quarryId ?? "", signal),
    queryKey: masterValueKeys.quarryColours(userId, quarryId ?? ""),
    staleTime: MASTER_VALUE_STALE_TIME_MS,
  });
}
