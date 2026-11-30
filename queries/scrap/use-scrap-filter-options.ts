import { useQuery } from "@tanstack/react-query";
import { fetchScrapFilterOptions } from "@/fetchers/scrap";
import { scrapKeys } from "@/queries/scrap/keys";

/** The quarries, colours, stages and roles the two scrap tables filter by, as one read. */
export function useScrapFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchScrapFilterOptions(userId, signal),
    queryKey: scrapKeys.filterOptions(userId),
  });
}
