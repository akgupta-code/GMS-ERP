import { useQuery } from "@tanstack/react-query";
import { fetchDaybookAttentionCounts } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";

/**
 * The administrator's attention counts. Read only for an administrator (`enabled`), so an employee
 * never sends the request. Every feed write invalidates it.
 */
export function useDaybookAttentionCounts(userId: string, enabled: boolean) {
  return useQuery({
    enabled,
    queryFn: ({ signal }) => fetchDaybookAttentionCounts(userId, signal),
    queryKey: daybookKeys.attentionCounts(userId),
  });
}
