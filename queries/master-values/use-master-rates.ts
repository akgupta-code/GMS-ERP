import { useQuery } from "@tanstack/react-query";
import { fetchMasterRates } from "@/fetchers/master-values";
import { hasRateIds, masterValueKeys, normalizeRateIds } from "@/queries/master-values/keys";
import { MASTER_VALUE_STALE_TIME_MS } from "@/queries/master-values/use-quarry-colours";
import type { MasterRate, MasterRateIds } from "@/types/master-value";

/** The names and rates of the master rows a draft picked; nothing is read until it picks one. */
export function useMasterRates(userId: string, ids: MasterRateIds) {
  const normalized = normalizeRateIds(ids);
  return useQuery<MasterRate[]>({
    enabled: hasRateIds(normalized),
    queryFn: ({ signal }) => fetchMasterRates(userId, normalized, signal),
    queryKey: masterValueKeys.rates(userId, normalized),
    staleTime: MASTER_VALUE_STALE_TIME_MS,
  });
}
