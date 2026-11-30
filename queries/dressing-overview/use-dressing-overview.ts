import { useQuery } from "@tanstack/react-query";
import { fetchDressingOverview } from "@/fetchers/dressing-overview";
import { dressingOverviewKeys } from "@/queries/dressing-overview/keys";

/** The dressing cards and the per-quarry stock table for the active member. */
export function useDressingOverview(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchDressingOverview(userId, signal),
    queryKey: dressingOverviewKeys.current(userId),
  });
}
