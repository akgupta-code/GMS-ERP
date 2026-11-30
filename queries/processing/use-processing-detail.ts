import { useQuery } from "@tanstack/react-query";
import { fetchProcessingDetail } from "@/fetchers/processing-detail";
import { processingKeys } from "@/queries/processing/keys";

/**
 * The processing entry's details sheet, addressed by its `PRC-n` code; idle when no code is known.
 * The sheet is mounted with its workspace, so a cached entry paints at once and a new one reads.
 */
export function useProcessingDetail(userId: string, processingCode: string | undefined) {
  return useQuery({
    enabled: processingCode !== undefined,
    queryFn: ({ signal }) => fetchProcessingDetail(userId, processingCode ?? "", signal),
    queryKey: processingKeys.detail(userId, processingCode ?? ""),
  });
}
