import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchSlabTable } from "@/fetchers/slabs";
import { useTableSettingsReady } from "@/hooks/use-table-settings-ready";
import { slabKeys } from "@/queries/slabs/keys";
import type { SlabTableParams } from "@/types/slabs";

/**
 * One page of the slab register for the active search, facets, status tab, date and dimension
 * range. The previous page stays on screen while the next request loads.
 */
export function useSlabTable(userId: string, params: SlabTableParams, enabled = true) {
  const ready = useTableSettingsReady();
  return useQuery({
    enabled: ready && enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchSlabTable(userId, params, signal),
    queryKey: slabKeys.table(userId, params),
  });
}
