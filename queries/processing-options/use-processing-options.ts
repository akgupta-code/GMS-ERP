import { useQuery } from "@tanstack/react-query";
import { fetchProcessingOptions } from "@/fetchers/processing-options";
import { processingOptionKeys } from "@/queries/processing-options/keys";

/**
 * The member-readable processing line and consumable options used by employees. Admins read
 * the full master category endpoints, which carry usage, versions, and rates.
 */
export function useProcessingOptions(userId: string, enabled: boolean) {
  return useQuery({
    enabled,
    queryFn: () => fetchProcessingOptions(userId),
    queryKey: processingOptionKeys.list(userId),
  });
}
