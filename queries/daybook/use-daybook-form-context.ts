import { useQuery } from "@tanstack/react-query";
import { fetchDaybookFormContext } from "@/fetchers/daybook";
import { daybookKeys } from "@/queries/daybook/keys";

/** The entry types the form offers. They change only by migration, so they stay cached for the session. */
export function useDaybookFormContext(userId: string) {
  return useQuery({
    gcTime: Number.POSITIVE_INFINITY,
    queryFn: ({ signal }) => fetchDaybookFormContext(userId, signal),
    queryKey: daybookKeys.formContext(userId),
    staleTime: Number.POSITIVE_INFINITY,
  });
}
