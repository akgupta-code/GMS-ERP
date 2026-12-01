import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchProcessingOverview } from "@/fetchers/processing-overview";
import { processingOverviewKeys } from "@/queries/processing-overview/keys";
import type { ProcessingOverviewPeriod } from "@/types/processing-overview";

/**
 * The processing overview for the active period. A period change keeps the previous blocks on
 * screen while the new period loads.
 */
export function useProcessingOverview(
  userId: string,
  period: ProcessingOverviewPeriod,
  today: string | null,
  enabled = true
) {
  return useQuery({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchProcessingOverview(userId, period, today, signal),
    queryKey: processingOverviewKeys.period(userId, period, today),
  });
}
