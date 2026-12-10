import { useQuery } from "@tanstack/react-query";
import { fetchMasterRateSchedules } from "@/fetchers/master-rates";
import { masterRateKeys } from "@/queries/master-rates/keys";
import type { MasterRateSchedulePeriod, MasterRateScheduleQuery } from "@/types/master-rate";

function hasScheduleMaster(query: MasterRateScheduleQuery): boolean {
  return (
    query.power ||
    query.dressingIds.length > 0 ||
    query.sawingIds.length > 0 ||
    query.consumableIds.length > 0 ||
    (query.carrierId !== null && query.quarryId !== null)
  );
}

/**
 * The dated rows of the masters a draft names, for its entry previews. A member gets no rows, so
 * the preview reads the rate only where the database returns one.
 */
export function useMasterRateSchedules(userId: string, query: MasterRateScheduleQuery) {
  return useQuery<MasterRateSchedulePeriod[]>({
    enabled: hasScheduleMaster(query),
    queryFn: ({ signal }) => fetchMasterRateSchedules(userId, query, signal),
    queryKey: masterRateKeys.schedule(userId, query),
  });
}
