import { useQuery } from "@tanstack/react-query";
import { fetchSawingFilterOptions } from "@/fetchers/sawing";
import { sawingKeys } from "@/queries/sawing/keys";

/** The quarries, colours, machines and output variances the sawing table filters by, as one read. */
export function useSawingFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchSawingFilterOptions(userId, signal),
    queryKey: sawingKeys.filterOptions(userId),
  });
}
