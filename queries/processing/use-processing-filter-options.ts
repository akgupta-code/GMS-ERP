import { useQuery } from "@tanstack/react-query";
import { fetchProcessingFilterOptions } from "@/fetchers/processing";
import { processingKeys } from "@/queries/processing/keys";

/** The quarries, colours, stages, lines, consumables and scrap outcomes the table filters by. */
export function useProcessingFilterOptions(userId: string) {
  return useQuery({
    queryFn: ({ signal }) => fetchProcessingFilterOptions(userId, signal),
    queryKey: processingKeys.filterOptions(userId),
  });
}
