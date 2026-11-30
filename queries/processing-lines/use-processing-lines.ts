import { useQuery } from "@tanstack/react-query";
import { fetchProcessingLines } from "@/fetchers/processing-lines";
import { processingLineKeys } from "@/queries/processing-lines/keys";

export function useProcessingLines(userId: string, enabled = true) {
  return useQuery({
    enabled,
    queryFn: () => fetchProcessingLines(userId),
    queryKey: processingLineKeys.lists(userId),
  });
}
