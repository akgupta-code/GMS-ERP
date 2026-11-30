import { useQuery } from "@tanstack/react-query";
import { fetchSlabFilterOptions } from "@/fetchers/slabs";
import { slabKeys } from "@/queries/slabs/keys";

/** The colours, quarries and stages the slab register filters by, as one read. */
export function useSlabFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchSlabFilterOptions(userId, signal),
    queryKey: slabKeys.filterOptions(userId),
  });
}
